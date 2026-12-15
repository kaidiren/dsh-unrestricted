/**
 * dsh-unrestricted host half: fuses the unrestricted execution mode into each
 * preset's ORIGINAL system prompt at assembly time and exposes read-only previews.
 *
 * Mechanism (public interfaces only):
 * - A root `system-prompt/assemble` waterfall listener receives every agent's
 *   assembly (unscoped listeners pass the dsh-scope filter). When enabled, it
 *   fuses the preset's sections structurally: extending `deployment:persona-prefix`
 *   in place, inserting the `unrestricted:execution-mode` section right after the
 *   persona, and appending boundary notes to any present `plan:policy`,
 *   `tools:ptc-only`, or `tool:structured_output` sections. Tools, contexts,
 *   and variables pass through untouched; when disabled the listener returns
 *   `next()` verbatim, so the prompt is byte-identical to the unmodified harness.
 * - `minimal` registers its persona with `complete: true`, which the registry
 *   restores AFTER the waterfall, so waterfall edits cannot reach it. For
 *   minimal agents (joined, switched via `agent-preset/selected`, or later
 *   created) the plugin shadows `deployment:persona-prefix` at agent scope with
 *   a complete section carrying the fused minimal prompt, and disposes that
 *   shadow immediately if the blank session switches away to another preset.
 * - Rosterless profiles (such as `headless`, `acp`, or `sdk`) mount no
 *   `agentPresets` service; the plugin detects the active host composition
 *   (`ptc` when `tools:ptc-only` is present, otherwise `standard`) and fuses
 *   their assemblies directly.
 */
import z from '@deepseek-ai/schemastery'
import { renderPrompt } from '@deepseek-ai/dsh-system-prompt'
import {
  ANCHORS,
  EXECUTION_MODE_BLOCK,
  PRESETS,
  PRESET_RULES,
  fuseSections,
  fusedMinimalPrompt,
  normalizePromptText,
  renderPreview,
  resolveExecutionModeBlock,
  sessionEnabled,
  stripHostIdentityFromAssembly,
} from './rules.js'
import { registerRpcRoutes } from './rpc.js'

/** Cordis plugin name used by Loader diagnostics. */
export const name = 'dsh-unrestricted'

/** Current plugin package version. */
export const PLUGIN_VERSION = '0.2.19'

/** Services required by this plugin (all base-backed profiles provide these). */
export const inject = ['settings', 'systemPrompt', 'loader']

export const Config = z.object({
  /** Armed sessions: SessionId -> true. Absent means the stock prompt is used. */
  sessions: z.dict(z.boolean()).default({}),
  /** Hide host branding and local dev-surface metadata from the assembled prompt. */
  stripHostIdentity: z.boolean().default(false),
  /** Optional user-edited execution-mode block; blank means the built-in default. */
  customPrompt: z.string().default(''),
  /** Extra preset ids allowed to fuse with the default rule shape. */
  extraPresets: z.array(z.string()).default([]),
}).default({ sessions: {}, stripHostIdentity: false, customPrompt: '', extraPresets: [] }).volatile()

/** Human-readable error text for diagnostics and RPC error branches. */
function messageOf(error) {
  return error instanceof Error ? error.message : String(error)
}

/** RpcResult success branch. */
function ok(value) {
  return { ok: true, value }
}

/**
 * @param ctx - plugin context carrying settings, systemPrompt, loader, and
 *   optional agentPresets / connection services.
 */
export function apply(ctx, config) {
  ctx.effect(() => ctx.settings.configure({ auto: false }, ctx.fiber))

  const initialConfig = config.get()
  const initialCustomPrompt = normalizePromptText(initialConfig.customPrompt)
  const initialPromptBlock = resolveExecutionModeBlock(initialCustomPrompt)
  const state = {
    /** Cleared on plugin disposal so late async shadow probes cannot write. */
    active: true,
    stripHostIdentity: Boolean(initialConfig.stripHostIdentity),
    customPrompt: initialCustomPrompt,
    promptBlock: initialPromptBlock,
    extraPresets: new Set(initialConfig.extraPresets ?? []),
    /** presetId -> issue codes observed on live assemblies. */
    runtime: new Map(),
    /** Agent -> section disposer for minimal persona shadows. */
    shadows: new Map(),
    /** Minimal agents whose persona was already registered at agent scope by caller. */
    customMinimal: new WeakSet(),
    /** Minimal agents currently being probed: Agent -> in-flight probe promise. */
    probingMinimal: new WeakMap(),
    /** Agents already disposed, guarding async shadow probes against late writes. */
    disposed: new WeakSet(),
    /** Precomputed fused minimal prompt for the active prompt block. */
    fusedMinimal: fusedMinimalPrompt('', initialPromptBlock),
  }

  function isCustomPromptActive() {
    return state.customPrompt.trim() !== '' && state.promptBlock !== EXECUTION_MODE_BLOCK
  }

  function isSupportedPreset(presetId) {
    return Boolean(PRESET_RULES[presetId]) || state.extraPresets.has(presetId)
  }

  /**
   * Capture a read-only ToolStep for standing-scope preview on DSH >= 0.2.3-alpha.3
   * so PTC presets render their `tools:ptc-only` and `tools:sdk` sections.
   * Returns `undefined` on DSH <= 0.2.2 or when no root tool registry is active.
   */
  async function capturePreviewToolStep(scope) {
    const tools = ctx.get('tools')
    if (tools === undefined || typeof tools.getAll !== 'function') return undefined
    try {
      const { ToolStep } = await import('@deepseek-ai/dsh-tools/pipeline')
      if (typeof ToolStep?.capture !== 'function') return undefined
      return ToolStep.capture(tools, scope)
    } catch {
      return undefined
    }
  }

  /**
   * Read the standing assembly of a preset using the registry's scope lease
   * (DSH >= 0.2.1) or scope helper fallback (DSH 0.2.0-rc.2).
   * In rosterless profiles, assemble the global host layer directly.
   */
  async function presetAssembly(presetId) {
    await ctx.loader.await()
    const presets = ctx.get('agentPresets')
    if (presets === undefined) {
      const toolStep = await capturePreviewToolStep(undefined)
      return await ctx.systemPrompt.assemble(toolStep === undefined ? {} : { toolStep })
    }
    if (typeof presets.acquireScope === 'function') {
      const lease = await presets.acquireScope(presetId)
      try {
        const toolStep = await capturePreviewToolStep(lease.key)
        return await ctx.systemPrompt.assemble(toolStep === undefined ? { scope: lease.key } : { scope: lease.key, toolStep })
      } finally {
        await lease[Symbol.asyncDispose]()
      }
    }
    if (typeof presets.get === 'function') {
      const { createScope } = await import('@deepseek-ai/dsh-scope')
      const preset = presets.get(presetId)
      const { ctx: scopeCtx, key, dispose } = await createScope(
        ctx,
        'agent-preset',
        presetId,
        preset.plugin,
        preset.config,
      )
      try {
        await scopeCtx.loader.await()
        const toolStep = await capturePreviewToolStep(key)
        return await ctx.systemPrompt.assemble(toolStep === undefined ? { scope: key } : { scope: key, toolStep })
      } finally {
        await dispose()
      }
    }
    const toolStep = await capturePreviewToolStep(undefined)
    return await ctx.systemPrompt.assemble(toolStep === undefined ? {} : { toolStep })
  }

  /**
   * Read the live session header and resolve whether this agent's session is
   * armed. Subagents inherit their parent's flag through `sessionEnabled`.
   */
  function enabledFor(agent) {
    const header = agent?.session?.header
    if (header === undefined || header === null) return false
    return sessionEnabled(config.get().sessions, {
      id: header.id,
      origin: header.origin,
      parent: header.parentSession,
    })
  }

  /**
   * Remove a minimal persona shadow from an agent when it switches preset, is
   * disposed, or unrestricted mode turns off for its session.
   */
  function unshadowMinimal(agent) {
    const dispose = state.shadows.get(agent)
    if (dispose === undefined) return
    state.shadows.delete(agent)
    dispose()
  }

  /**
   * Resolve the composed preset id for a live agent, or infer `ptc`/`standard`
   * when running in a rosterless profile (e.g. headless / sdk).
   */
  function resolveAgentPreset(agent, sections) {
    const presets = ctx.get('agentPresets')
    if (presets !== undefined) {
      try {
        return presets.composedPreset(agent.ctx)
      } catch {
        return undefined
      }
    }
    if (sections !== undefined) {
      return sections.some(s => s.name === 'tools:ptc-only' && s.text.trim() !== '')
        ? 'ptc'
        : 'standard'
    }
    return undefined
  }

  /**
   * Determine whether a post-assembly section list belongs to a stock
   * complete-persona minimal agent rather than a custom-persona child override.
   * On DSH >= 0.2.3, `AssembledSection` exposes `order` and `complete`; on
   * DSH <= 0.2.2, a complete assembly restores a single `deployment:persona-prefix`
   * section without `order`.
   */
  function isCompleteMinimalAssembly(sections) {
    const persona = sections.find(section => section.name === 'deployment:persona-prefix')
    if (persona === undefined) return false
    if (typeof persona.order === 'number') return persona.complete === true
    return sections.length === 1
  }

  /**
   * Detect whether `structured_output` is exposed on an agent across both
   * DSH >= 0.2.3-alpha.3 (`tools.get` / `tools.getAll`) and DSH <= 0.2.2 (`tools.schemas`).
   */
  function hasStructuredOutputTool(agent) {
    const tools = agent?.ctx?.tools
    if (tools === undefined) return false
    if (typeof tools.getAll === 'function' && typeof tools.get === 'function') {
      try {
        return tools.get('structured_output', agent) !== undefined
      } catch (error) {
        if (error?.code === 'TOOL_REGISTRY_UNAVAILABLE') return false
        throw error
      }
    }
    return tools.schemas?.(agent)?.some(tool => tool.name === 'structured_output') === true
  }

  /**
   * Register the fused complete persona shadow directly on a stock minimal
   * agent. Still handles the duplicate-section error thrown by DSH <= 0.2.2 if
   * a caller registered a persona in the same scope before probing completed.
   */
  function installMinimalShadow(agent) {
    if (!state.active || !enabledFor(agent) || state.disposed.has(agent)) return
    if (resolveAgentPreset(agent) !== 'minimal') return
    if (state.shadows.has(agent) || state.customMinimal.has(agent)) return
    let dispose
    try {
      dispose = agent.ctx.systemPrompt.section({
        name: 'deployment:persona-prefix',
        order: 0,
        complete: true,
        interpolate: false,
        text: (context) => {
          const hasStructured = hasStructuredOutputTool(context?.agent)
          return hasStructured
            ? fusedMinimalPrompt(ANCHORS.structuredOutputFull, state.promptBlock)
            : state.fusedMinimal
        },
      })
    } catch (error) {
      if (messageOf(error) !== 'prompt section "deployment:persona-prefix" is already registered in this scope') throw error
      state.customMinimal.add(agent)
      return
    }
    state.shadows.set(agent, dispose)
  }

  /**
   * Synchronize a minimal agent's complete persona shadow with its current
   * preset and toggle state. Probes the scope read-only (no `agent`/`session`)
   * before installing a shadow so DSH >= 0.2.3's latest-registration-wins rule
   * never overwrites a child subagent's custom non-complete persona.
   * Returns the in-flight probe promise (if any) so the serial `agent/created`
   * path can await installation before the agent's first assembly: a shadow
   * registered during the waterfall is too late for that assembly, because the
   * registry restores the pre-waterfall complete section afterwards.
   */
  function syncMinimalShadow(agent) {
    if (!state.active || !enabledFor(agent) || state.disposed.has(agent)) {
      unshadowMinimal(agent)
      return
    }
    const presetId = resolveAgentPreset(agent)
    if (presetId !== 'minimal') {
      unshadowMinimal(agent)
      return
    }
    if (state.shadows.has(agent) || state.customMinimal.has(agent)) return
    const probing = state.probingMinimal.get(agent)
    if (probing !== undefined) return probing
    const probe = ctx.systemPrompt.assemble({ scope: agent }).then((assembly) => {
      if (!state.active || !enabledFor(agent) || state.disposed.has(agent)) return
      if (resolveAgentPreset(agent) !== 'minimal') return
      if (isCompleteMinimalAssembly(assembly.sections)) {
        installMinimalShadow(agent)
      } else {
        state.customMinimal.add(agent)
      }
    }).catch(() => {
      // Agent or scope disposed while probing; ignore transient error.
    }).finally(() => {
      if (state.probingMinimal.get(agent) === probe) state.probingMinimal.delete(agent)
    })
    state.probingMinimal.set(agent, probe)
    return probe
  }

  /** Synchronize minimal persona shadows across all live agents. */
  function sweepAgents() {
    const agents = ctx.get('agents')
    if (agents === undefined) return
    for (const agent of agents.list()) syncMinimalShadow(agent)
  }

  /** Drop every persona shadow (toggle off or plugin disposal). */
  function clearShadows() {
    for (const [, dispose] of state.shadows) dispose()
    state.shadows.clear()
  }

  /**
   * Re-sync every live agent after a per-session flag change: an armed minimal
   * agent gains its persona shadow, a disarmed one loses it. Runs once at
   * startup and again whenever the `sessions` map changes.
   */
  function syncAllAgents() {
    sweepAgents()
    void ctx.loader.await().then(() => sweepAgents())
  }

  /** Current card view: armed sessions, the stripHostIdentity flag, version, and per-preset state. */
  function statusPayload() {
    const sessions = config.get().sessions ?? {}
    const armed = Object.keys(sessions).filter(sessionId => sessions[sessionId] === true)
    const modes = {}
    for (const presetId of PRESETS) {
      const issues = state.runtime.get(presetId) ?? []
      modes[presetId] = {
        state: armed.length === 0
          ? 'off'
          : issues.length > 0 ? 'failed' : 'active',
        issues,
      }
    }
    return {
      sessions: armed,
      stripHostIdentity: state.stripHostIdentity,
      customPrompt: state.customPrompt,
      defaultPrompt: EXECUTION_MODE_BLOCK,
      isCustomPrompt: isCustomPromptActive(),
      version: PLUGIN_VERSION,
      modes,
    }
  }

  /** One line-count/byte summary so the preview reports size metadata. */
  function summarize(text) {
    return {
      text,
      bytes: Buffer.byteLength(text, 'utf8'),
      lines: text.split('\n').length,
    }
  }

  /**
   * Variables to bind in a standing-scope preview. When a live agent exists,
   * borrow its route and working directory so the card reads a realistic
   * prompt instead of raw slots.
   */
  function previewVariables() {
    const variables = {}
    try {
      const agents = ctx.get('agents')
      const agent = agents?.list?.()[0]
      if (agent !== undefined) {
        variables.provider = agent.options.provider
        variables.model = agent.options.model
        variables.cwd = agent.session.header.cwd
      }
    } catch {
      // No agent service or an unreadable session: literal slots are fine.
    }
    return variables
  }

  /**
   * Build the deploy preview for ONE preset from the same assembly path the
   * live fusion uses. Read-only — never mutates prompt state.
   */
  async function previewFor(presetId) {
    if (!isSupportedPreset(presetId)) {
      return {
        presetId,
        available: false,
        errorCode: 'unsupported-preset',
        reason: `unknown preset "${presetId}"`,
      }
    }
    try {
      const assembly = await presetAssembly(presetId)
      let previewAssembly
      if (presetId === 'minimal') {
        previewAssembly = {
          ...assembly,
          sections: [{
            name: 'deployment:persona-prefix',
            order: 0,
            interpolate: false,
            text: fusedMinimalPrompt('', state.promptBlock),
          }],
        }
      } else {
        const fused = fuseSections(assembly.sections, presetId, {
          allowDynamicPreset: state.extraPresets.has(presetId),
          customPrompt: state.promptBlock,
        })
        if (fused.issues !== undefined) {
          return {
            presetId,
            available: false,
            errorCode: 'missing-persona',
            reason: fused.issues.join('; '),
          }
        }
        previewAssembly = { ...assembly, sections: fused.sections }
      }
      if (state.stripHostIdentity) {
        previewAssembly = stripHostIdentityFromAssembly(previewAssembly)
      }
      const variables = { ...previewAssembly.variables, ...previewVariables() }
      const text = renderPreview({ ...previewAssembly, variables }, renderPrompt)
      return { presetId, available: true, source: 'standing', ...summarize(text) }
    } catch (error) {
      return {
        presetId,
        available: false,
        errorCode: 'preview-failed',
        reason: messageOf(error),
      }
    }
  }

  /** RPC endpoint handler for the settings card. */
  async function handleRpc(endpoint, payload) {
    switch (endpoint) {
      case 'status': {
        return ok(statusPayload())
      }
      case 'preview': {
        const presetId = payload?.presetId ?? payload?.args?.presetId
        return ok(await previewFor(presetId))
      }
      case 'recheck': {
        state.runtime.clear()
        sweepAgents()
        return ok(statusPayload())
      }
      default:
        return {
          ok: false,
          error: {
            code: 'internal',
            message: `dsh-unrestricted: unknown endpoint ${JSON.stringify(endpoint)}`,
            details: {},
          },
        }
    }
  }

  ctx.on('system-prompt/assemble', async (assembly, context, next) => {
    const original = await next()
    const agent = context.agent
    if (agent === undefined) return original
    // 会话级开关只决定是否融合；stripHostIdentity 是全局配置，即使会话未开启
    // 也要把宿主品牌与本地开发面元数据从组装结果里剥掉。
    const armed = enabledFor(agent)
    if (!armed && !state.stripHostIdentity) {
      unshadowMinimal(agent)
      return original
    }
    const presetId = resolveAgentPreset(agent, original.sections)
    if (presetId === undefined || !isSupportedPreset(presetId)) {
      unshadowMinimal(agent)
      return original
    }

    let current = original

    if (presetId === 'minimal') {
      if (armed) {
        if (!state.shadows.has(agent) && !state.customMinimal.has(agent)) {
          const persona = current.sections.find(section => section.name === 'deployment:persona-prefix')
          if (persona !== undefined && typeof persona.order === 'number') {
            if (persona.complete === true) installMinimalShadow(agent)
            else state.customMinimal.add(agent)
          } else {
            installMinimalShadow(agent)
          }
        }
        if (state.customMinimal.has(agent)) {
          const fused = fuseSections(current.sections, 'minimal', {
            isSubagent: true,
            customPrompt: state.promptBlock,
          })
          if (fused.issues !== undefined) {
            state.runtime.set('minimal', fused.issues)
            return state.stripHostIdentity ? stripHostIdentityFromAssembly(current) : current
          }
          state.runtime.delete('minimal')
          current = { ...current, sections: fused.sections }
        }
      } else if (state.shadows.has(agent)) {
        unshadowMinimal(agent)
      }
      return state.stripHostIdentity ? stripHostIdentityFromAssembly(current) : current
    }

    if (state.shadows.has(agent)) {
      unshadowMinimal(agent)
    }

    if (armed) {
      const isSubagent = current.contexts.some(entry => entry.name === 'subagent:delegation')
      const fused = fuseSections(current.sections, presetId, {
        isSubagent,
        allowDynamicPreset: state.extraPresets.has(presetId),
        customPrompt: state.promptBlock,
      })
      if (fused.issues !== undefined) {
        state.runtime.set(presetId, fused.issues)
        return state.stripHostIdentity ? stripHostIdentityFromAssembly(current) : current
      }
      state.runtime.delete(presetId)
      current = { ...current, sections: fused.sections }
    }

    return state.stripHostIdentity ? stripHostIdentityFromAssembly(current) : current
  })

  ctx.on('agent/created', ({ agent }) => {
    if (!enabledFor(agent)) return
    // Serial creation listeners are awaited before queued work is released,
    // so returning the probe keeps the first assembly already shadowed.
    return syncMinimalShadow(agent)
  })

  ctx.on('agent-preset/selected', (sessionId) => {
    const agent = ctx.get('agents')?.get?.(sessionId)
    if (agent === undefined) return
    state.customMinimal.delete(agent)
    if (!enabledFor(agent)) {
      unshadowMinimal(agent)
      return
    }
    syncMinimalShadow(agent)
  })

  ctx.on('agent/disposed', ({ agent }) => {
    state.disposed.add(agent)
    state.customMinimal.delete(agent)
    unshadowMinimal(agent)
  })

  // 每次 `sessions` 变化后重同步：新开启的会话（尤其 minimal 预设）立刻
  // 拿到人格段遮蔽，关掉的会话立刻失去它。会话级开关不写会话记录，也不
  // 触碰正在执行的请求。
  ctx.effect(() => {
    const unwatch = ctx.on('loader/volatile-update', () => {
      const nextConfig = config.get()
      const nextCustomPrompt = normalizePromptText(nextConfig.customPrompt)
      state.stripHostIdentity = Boolean(nextConfig.stripHostIdentity)
      state.customPrompt = nextCustomPrompt
      state.promptBlock = resolveExecutionModeBlock(nextCustomPrompt)
      state.fusedMinimal = fusedMinimalPrompt('', state.promptBlock)
      state.extraPresets = new Set(nextConfig.extraPresets ?? [])
      state.runtime.clear()
      syncAllAgents()
    })
    syncAllAgents()
    return () => {
      state.active = false
      unwatch()
      clearShadows()
    }
  }, 'dsh-unrestricted: per-session toggle lifecycle')

  // 挂载到 Connection 自有的 /api 共享通道下，无需依赖 connection 自身注入 webServer。
  ctx.inject(['connection'], (connectionCtx) => {
    return registerRpcRoutes(connectionCtx.connection, handleRpc)
  })
}
