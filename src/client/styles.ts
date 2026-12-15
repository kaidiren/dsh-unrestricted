/**
 * Stylesheet for the unrestricted settings card. Injected once as a single
 * <style data-plugin="dsh-unrestricted"> tag; colors and geometry come from
 * DSH's shared --dsw-* design tokens so Web and Desktop (light & dark themes)
 * match native Settings cards.
 */

const CSS = `
.dsh-unrestricted-root {
  display: flex;
  flex-direction: column;
  gap: var(--dsw-space-3, 12px);
  width: 100%;
  max-width: 760px;
  box-sizing: border-box;
  color: var(--dsw-alias-label-primary);
}

.dsh-unrestricted-card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  box-sizing: border-box;
  border: 1px solid var(--dsw-alias-settings-card-stroke, var(--dsw-alias-border-l2));
  border-radius: var(--dsw-radius-xl, 12px);
  padding: 16px 18px;
  background: var(--dsw-alias-settings-card-fill, var(--dsw-alias-bg-layer-3));
}

.dsh-unrestricted-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px 14px;
}

.dsh-unrestricted-headerTitle {
  display: flex;
  min-width: 0;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.dsh-unrestricted-headerControls {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.dsh-unrestricted-switchLabel {
  color: var(--dsw-alias-label-secondary);
  font-size: 13px;
  line-height: 18px;
  user-select: none;
}

.dsh-unrestricted-title {
  margin: 0;
  font-size: 15px;
  line-height: 22px;
  font-weight: 600;
  color: var(--dsw-alias-label-primary);
}

.dsh-unrestricted-subtitle {
  margin: 0;
  font-size: 14px;
  line-height: 20px;
  font-weight: 600;
  color: var(--dsw-alias-label-primary);
}

.dsh-unrestricted-description {
  margin: 0;
  font-size: 13px;
  line-height: 20px;
  color: var(--dsw-alias-label-secondary);
}

.dsh-unrestricted-note {
  margin: 0;
  font-size: 12px;
  line-height: 18px;
  color: var(--dsw-alias-label-tertiary);
}

.dsh-unrestricted-optionRow {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px 16px;
  padding-top: 12px;
  border-top: 1px solid var(--dsw-alias-border-l3, var(--dsw-alias-border-l2));
}

.dsh-unrestricted-optionCopy {
  display: flex;
  flex: 1;
  min-width: 0;
  flex-direction: column;
  gap: 3px;
}

.dsh-unrestricted-banner {
  margin: 0;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-md, 8px);
  padding: 9px 12px;
  font-size: 13px;
  line-height: 19px;
  overflow-wrap: anywhere;
}

.dsh-unrestricted-banner[data-tone='error'] {
  border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 45%, var(--dsw-alias-border-l2));
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 8%, transparent);
  color: var(--dsw-alias-state-error-primary);
}

.dsh-unrestricted-banner[data-tone='success'] {
  border-color: color-mix(in srgb, var(--dsw-alias-state-success-primary) 45%, var(--dsw-alias-border-l2));
  background: color-mix(in srgb, var(--dsw-alias-state-success-primary) 8%, transparent);
  color: var(--dsw-alias-state-success-primary);
}

.dsh-unrestricted-banner[data-tone='info'] {
  border-color: color-mix(in srgb, var(--dsw-alias-state-business-primary) 40%, var(--dsw-alias-border-l2));
  background: color-mix(in srgb, var(--dsw-alias-state-business-primary) 8%, transparent);
  color: var(--dsw-alias-label-secondary);
}

.dsh-unrestricted-modes {
  display: flex;
  flex-direction: column;
  margin: 0;
  padding: 0;
  list-style: none;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-lg, 10px);
  background: var(--dsw-alias-bg-layer-2);
  overflow: hidden;
}

.dsh-unrestricted-mode {
  display: flex;
  flex-direction: column;
  padding: 12px 14px;
}

.dsh-unrestricted-mode + .dsh-unrestricted-mode {
  border-top: 1px solid var(--dsw-alias-border-l3, var(--dsw-alias-border-l2));
}

.dsh-unrestricted-modeMain {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px 14px;
}

.dsh-unrestricted-modeInfo {
  display: flex;
  flex: 1;
  min-width: 200px;
  flex-direction: column;
  gap: 3px;
}

.dsh-unrestricted-modeHeading {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.dsh-unrestricted-modeName {
  font-size: 13px;
  line-height: 19px;
  font-weight: 600;
  color: var(--dsw-alias-label-primary);
}

.dsh-unrestricted-modeDesc {
  margin: 0;
  padding-left: 16px;
  font-size: 12px;
  line-height: 18px;
  color: var(--dsw-alias-label-tertiary);
}

.dsh-unrestricted-mono {
  font-family: var(--ds-font-family-code, ui-monospace, SFMono-Regular, Menlo, monospace);
  font-size: 11px;
}

.dsh-unrestricted-issues {
  margin: 6px 0 0;
  padding-left: 16px;
  color: var(--dsw-alias-state-error-primary);
  font-size: 12px;
  line-height: 18px;
  overflow-wrap: anywhere;
}

.dsh-unrestricted-preview {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px dashed var(--dsw-alias-border-l2);
}

.dsh-unrestricted-previewHeader {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
}

.dsh-unrestricted-previewMeta {
  margin: 0;
  font-size: 12px;
  line-height: 18px;
  color: var(--dsw-alias-label-tertiary);
}

.dsh-unrestricted-previewText {
  max-height: 320px;
  margin: 0;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-md, 8px);
  padding: 10px 12px;
  background: var(--dsw-alias-bg-layer-1, var(--dsw-alias-bg-layer-3));
  color: var(--dsw-alias-label-secondary);
  font-family: var(--ds-font-family-code, ui-monospace, SFMono-Regular, Menlo, monospace);
  font-size: 12px;
  line-height: 18px;
  overflow: auto;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

/* 输入框工具行里的会话级开关：与相邻的「自动继续」保持同一行高、间距与
   字号，标签前置、胶囊开关后置。开关本体使用宿主原生 Switch，这里只负责
   摆放与命中区域。 */
.dsh-unrestricted-composer {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 32px;
  max-width: 100%;
  font: inherit;
}

.dsh-unrestricted-composerLabel {
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 13px;
  font-weight: 500;
  line-height: 20px;
  white-space: nowrap;
}

.dsh-unrestricted-composer[data-enabled='true'] .dsh-unrestricted-composerLabel {
  color: var(--dsw-alias-label-primary);
}

.dsh-unrestricted-composerSwitch {
  display: inline-flex;
  align-items: center;
  flex: none;
  min-height: 32px;
}

.dsh-unrestricted-composerSwitch > button {
  position: relative;
}

/* 拉满 32px 的可点区域，但视觉上仍是 36x20 的胶囊。 */
.dsh-unrestricted-composerSwitch > button::before {
  content: '';
  position: absolute;
  inset: -6px -3px;
}

.dsh-unrestricted-armed {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 10px 12px;
  border-radius: var(--dsw-radius-md, 8px);
  background: var(--dsw-alias-bg-layer-2, transparent);
}

.dsh-unrestricted-sessions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.dsh-unrestricted-sessionTag {
  max-width: 260px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dsh-unrestricted-editor {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-top: 10px;
  border-top: 1px solid var(--dsw-alias-border-l3, var(--dsw-alias-border-l2));
}

.dsh-unrestricted-editorInput {
  width: 100%;
  min-height: 240px;
  max-height: 520px;
  box-sizing: border-box;
  margin: 0;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-md, 8px);
  padding: 10px 12px;
  background: var(--dsw-alias-bg-layer-1, var(--dsw-alias-bg-layer-2));
  color: var(--dsw-alias-label-primary);
  font-family: var(--ds-font-family-code, ui-monospace, SFMono-Regular, Menlo, monospace);
  font-size: 12px;
  line-height: 18px;
  resize: vertical;
  outline: none;
  transition: border-color 120ms ease;
}

.dsh-unrestricted-editorInput:focus {
  border-color: var(--dsw-alias-state-business-primary, var(--dsw-alias-border-l1));
}

.dsh-unrestricted-editorInput:disabled {
  opacity: 0.65;
  cursor: not-allowed;
}

.dsh-unrestricted-editorFooter {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px 12px;
}

.dsh-unrestricted-editorStatus {
  flex: 1;
  min-width: 160px;
  margin: 0;
  font-size: 12px;
  line-height: 18px;
  color: var(--dsw-alias-label-tertiary);
}

.dsh-unrestricted-editorStatus[data-tone='success'] {
  color: var(--dsw-alias-state-success-primary);
}

.dsh-unrestricted-editorStatus[data-tone='warning'] {
  color: var(--dsw-alias-state-warning-primary, var(--dsw-alias-state-error-primary));
}

@media (max-width: 640px) {
  .dsh-unrestricted-card {
    padding: 14px;
  }

  .dsh-unrestricted-modeDesc,
  .dsh-unrestricted-issues {
    padding-left: 0;
  }

  .dsh-unrestricted-composerLabel {
    display: none;
  }
}
`

/** Inject the stylesheet once and clean it up when this effect disposes. */
/** Live `ensureStyles` mounts sharing the one stylesheet tag: only the last release removes it. */
let stylesheetMounts = 0

export function ensureStyles(): () => void {
  if (typeof document === 'undefined') return () => {}
  stylesheetMounts++
  let tag = document.querySelector<HTMLStyleElement>('style[data-plugin="dsh-unrestricted"]')
  if (tag === null) {
    tag = document.createElement('style')
    tag.dataset.plugin = 'dsh-unrestricted'
    document.head.appendChild(tag)
  }
  tag.textContent = CSS
  let released = false
  return () => {
    if (released) return
    released = true
    stylesheetMounts--
    if (stylesheetMounts <= 0) {
      stylesheetMounts = 0
      tag.remove()
    }
  }
}
