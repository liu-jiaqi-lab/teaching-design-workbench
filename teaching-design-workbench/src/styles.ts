/** Workbench styles. All chrome follows the host's theme tokens. */
export const CSS = `
.tdw-root {
  /* Match the original teacher-design web app's light blue palette. */
  --tdw-base: #f4f7fb;
  --tdw-panel: #ffffff;
  --tdw-panel-2: #f7f9fc;
  --tdw-overlay: #ffffff;
  --tdw-border: #e4e9f2;
  --tdw-border-strong: #d5dce8;
  --tdw-text: #172033;
  --tdw-muted: #667085;
  --tdw-accent: #1f5eff;
  --tdw-danger: #c4323b;
  --tdw-warn: #b76e00;
  --tdw-ok: #087a55;
  color-scheme: light;
  position: relative;
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  min-height: 0;
  overflow: hidden;
  background: var(--tdw-base);
  color: var(--tdw-text);
  font-family: "PingFang SC", "Microsoft YaHei", "Noto Sans SC", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  font-size: 13px;
  line-height: 1.5;
  -webkit-font-smoothing: antialiased;
}
.tdw-root *, .tdw-root *::before, .tdw-root *::after { box-sizing: border-box; }
.tdw-root button, .tdw-root input, .tdw-root select, .tdw-root textarea { font: inherit; }
.tdw-root :focus-visible { outline: 2px solid var(--tdw-accent); outline-offset: 1px; }
.tdw-root ::-webkit-scrollbar { width: 9px; height: 9px; }
.tdw-root ::-webkit-scrollbar-thumb { background: color-mix(in srgb, var(--tdw-border-strong) 80%, transparent); border-radius: 99px; border: 2px solid transparent; background-clip: padding-box; }
.tdw-root ::-webkit-scrollbar-track { background: transparent; }
.tdw-root h1, .tdw-root h2, .tdw-root h3, .tdw-root p { margin: 0; }
.tdw-root a { color: inherit; text-decoration: none; }

/* Header */
.tdw-header {
  flex: 0 0 58px;
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 0 18px;
  border-bottom: 1px solid var(--tdw-border);
  background: var(--tdw-panel);
  min-width: 0;
  z-index: 5;
}
.tdw-brand {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--tdw-text);
  cursor: pointer;
  flex: 0 0 auto;
  text-align: left;
}
.tdw-brand-mark {
  width: 38px;
  height: 38px;
  display: grid;
  place-items: center;
  border-radius: 12px;
  color: #fff;
  font-size: 20px;
  font-weight: 800;
  background: linear-gradient(145deg, color-mix(in srgb, var(--tdw-accent) 82%, #fff), var(--tdw-accent));
  box-shadow: inset 0 0 0 1px rgba(255,255,255,.16), 0 6px 14px color-mix(in srgb, var(--tdw-accent) 26%, transparent);
}
.tdw-brand-copy { display: flex; flex-direction: column; gap: 1px; min-width: 0; }
.tdw-brand-copy strong { font-size: 15px; font-weight: 800; letter-spacing: .01em; white-space: nowrap; }
.tdw-brand-copy small { color: var(--tdw-muted); font-size: 11px; letter-spacing: .06em; white-space: nowrap; }
.tdw-nav { display: flex; align-items: center; gap: 3px; margin-left: 10px; }
.tdw-nav__item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 11px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--tdw-muted);
  font-size: 12.5px;
  font-weight: 650;
  white-space: nowrap;
  cursor: pointer;
  transition: background .16s ease, color .16s ease;
}
.tdw-nav__item:hover { color: var(--tdw-text); background: var(--tdw-panel-2); }
.tdw-nav__item.is-active { color: var(--tdw-accent); background: color-mix(in srgb, var(--tdw-accent) 11%, transparent); }
.tdw-header__spacer { flex: 1 1 auto; min-width: 8px; }
.tdw-connection { display: inline-flex; align-items: center; gap: 6px; color: var(--tdw-muted); font-size: 11px; white-space: nowrap; }
.tdw-connection__dot { width: 7px; height: 7px; border-radius: 50%; background: var(--tdw-muted); }
.tdw-connection--up .tdw-connection__dot { background: var(--tdw-ok); box-shadow: 0 0 0 3px color-mix(in srgb, var(--tdw-ok) 15%, transparent); }
.tdw-connection--down .tdw-connection__dot { background: var(--tdw-danger); box-shadow: 0 0 0 3px color-mix(in srgb, var(--tdw-danger) 15%, transparent); }
.tdw-connection--checking .tdw-connection__dot { background: var(--tdw-warn); animation: tdw-pulse 1.2s ease-in-out infinite; }
@keyframes tdw-pulse { 0%, 100% { opacity: .35; } 50% { opacity: 1; } }

/* Frame */
.tdw-main {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  background:
    radial-gradient(circle at 8% -4%, rgba(31, 94, 255, .12), transparent 34%),
    radial-gradient(circle at 96% 12%, rgba(255, 182, 72, .11), transparent 26%),
    var(--tdw-base);
  background-attachment: fixed;
}
.tdw-connection-banner { width: 100%; max-width: 1360px; margin: 0 auto; padding: 14px 30px 0; }
.tdw-page { width: 100%; max-width: 1320px; margin: 0 auto; padding: 26px 30px 52px; }
.tdw-page--chapters { max-width: 1580px; }
.tdw-pagehead { display: flex; align-items: flex-end; justify-content: space-between; gap: 20px; flex-wrap: wrap; margin-bottom: 20px; }
.tdw-pagehead__copy { min-width: 240px; flex: 1 1 320px; }
.tdw-eyebrow { margin: 0 0 7px !important; color: var(--tdw-accent); font-size: 10.5px; font-weight: 800; letter-spacing: .16em; }
.tdw-pagehead h1 { font-size: clamp(26px, 3vw, 36px); line-height: 1.16; font-weight: 800; letter-spacing: -.035em; }
.tdw-pagehead__lead { margin-top: 9px !important; max-width: 780px; color: var(--tdw-muted); font-size: 13px; line-height: 1.75; }
.tdw-pagehead__actions { display: flex; align-items: center; flex-wrap: wrap; justify-content: flex-end; gap: 8px; }
.tdw-muted { color: var(--tdw-muted); font-size: 12px; }

/* Buttons */
.tdw-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 34px;
  padding: 0 13px;
  border: 1px solid transparent;
  border-radius: 9px;
  font-size: 12.5px;
  font-weight: 650;
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  transition: background .16s ease, border-color .16s ease, color .16s ease, opacity .16s ease;
}
.tdw-btn:hover { text-decoration: none; }
.tdw-btn:disabled, .tdw-btn.is-loading { opacity: .55; cursor: not-allowed; }
.tdw-btn--sm { height: 28px; padding: 0 10px; gap: 5px; font-size: 11.5px; border-radius: 8px; }
.tdw-btn--lg { height: 40px; padding: 0 18px; gap: 7px; font-size: 13.5px; border-radius: 10px; }
.tdw-btn--primary { color: #fff; background: var(--tdw-accent); border-color: var(--tdw-accent); box-shadow: 0 4px 10px color-mix(in srgb, var(--tdw-accent) 22%, transparent); }
.tdw-btn--primary:hover:not(:disabled) { background: color-mix(in srgb, var(--tdw-accent) 86%, #000); border-color: color-mix(in srgb, var(--tdw-accent) 86%, #000); }
.tdw-btn--success { color: #fff; background: #67c23a; border-color: #67c23a; }
.tdw-btn--success:hover:not(:disabled) { background: #5cae35; border-color: #5cae35; }
.tdw-btn--secondary { color: var(--tdw-text); background: var(--tdw-panel); border-color: var(--tdw-border-strong); }
.tdw-btn--secondary:hover:not(:disabled) { background: var(--tdw-panel-2); }
.tdw-btn--ghost { color: var(--tdw-muted); background: transparent; border-color: transparent; }
.tdw-btn--ghost:hover:not(:disabled) { color: var(--tdw-text); background: var(--tdw-panel-2); }
.tdw-btn--soft { color: var(--tdw-accent); background: color-mix(in srgb, var(--tdw-accent) 11%, transparent); border-color: color-mix(in srgb, var(--tdw-accent) 20%, transparent); }
.tdw-btn--soft:hover:not(:disabled) { background: color-mix(in srgb, var(--tdw-accent) 17%, transparent); }
.tdw-btn--danger { color: var(--tdw-danger); background: color-mix(in srgb, var(--tdw-danger) 8%, transparent); border-color: color-mix(in srgb, var(--tdw-danger) 25%, var(--tdw-border)); }
.tdw-btn--danger:hover:not(:disabled) { background: color-mix(in srgb, var(--tdw-danger) 14%, transparent); }
.tdw-btn--warning { color: var(--tdw-warn); background: color-mix(in srgb, var(--tdw-warn) 10%, transparent); border-color: color-mix(in srgb, var(--tdw-warn) 26%, var(--tdw-border)); }
.tdw-btn--warning:hover:not(:disabled) { background: color-mix(in srgb, var(--tdw-warn) 16%, transparent); }
.tdw-btn__label { display: inline-block; }

/* Badges */
.tdw-badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 20px;
  padding: 2px 8px;
  border-radius: 999px;
  color: var(--tdw-muted);
  background: var(--tdw-panel-2);
  font-size: 10.5px;
  font-weight: 700;
  line-height: 1.2;
  white-space: nowrap;
}
.tdw-badge__dot { width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
.tdw-badge--info { color: var(--tdw-accent); background: color-mix(in srgb, var(--tdw-accent) 11%, transparent); }
.tdw-badge--success { color: var(--tdw-ok); background: color-mix(in srgb, var(--tdw-ok) 11%, transparent); }
.tdw-badge--warning { color: var(--tdw-warn); background: color-mix(in srgb, var(--tdw-warn) 12%, transparent); }
.tdw-badge--danger { color: var(--tdw-danger); background: color-mix(in srgb, var(--tdw-danger) 11%, transparent); }

/* Alerts */
.tdw-alert {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  margin: 0 0 14px;
  padding: 11px 13px;
  border: 1px solid var(--tdw-border);
  border-radius: 11px;
  background: var(--tdw-panel);
  color: var(--tdw-text);
}
.tdw-alert__icon { flex: 0 0 auto; display: inline-flex; margin-top: 1px; color: var(--tdw-accent); }
.tdw-alert__body { flex: 1 1 auto; min-width: 0; }
.tdw-alert__body > strong { display: block; font-size: 12.5px; font-weight: 700; }
.tdw-alert__text { margin-top: 2px; color: var(--tdw-muted); font-size: 12px; line-height: 1.65; }
.tdw-alert__action { flex: 0 0 auto; align-self: center; }
.tdw-alert--info { background: color-mix(in srgb, var(--tdw-accent) 5%, var(--tdw-panel)); border-color: color-mix(in srgb, var(--tdw-accent) 18%, var(--tdw-border)); }
.tdw-alert--success { background: color-mix(in srgb, var(--tdw-ok) 6%, var(--tdw-panel)); border-color: color-mix(in srgb, var(--tdw-ok) 22%, var(--tdw-border)); }
.tdw-alert--warning { background: color-mix(in srgb, var(--tdw-warn) 6%, var(--tdw-panel)); border-color: color-mix(in srgb, var(--tdw-warn) 22%, var(--tdw-border)); }
.tdw-alert--warning .tdw-alert__icon { color: var(--tdw-warn); }
.tdw-alert--danger { background: color-mix(in srgb, var(--tdw-danger) 6%, var(--tdw-panel)); border-color: color-mix(in srgb, var(--tdw-danger) 22%, var(--tdw-border)); }
.tdw-alert--danger .tdw-alert__icon { color: var(--tdw-danger); }
.tdw-alert--success .tdw-alert__icon { color: var(--tdw-ok); }

/* Panels and headings */
.tdw-panel { background: var(--tdw-panel); border: 1px solid var(--tdw-border); border-radius: 14px; box-shadow: 0 1px 2px color-mix(in srgb, var(--tdw-text) 4%, transparent); }
.tdw-panel-heading { display: flex; align-items: flex-start; justify-content: space-between; gap: 14px; padding: 17px 19px 13px; }
.tdw-panel-heading h2 { margin: 0; font-size: 16px; font-weight: 750; letter-spacing: -.015em; }
.tdw-panel-heading p { margin: 4px 0 0; color: var(--tdw-muted); font-size: 11.5px; }
.tdw-panel-heading__meta { flex: 0 0 auto; display: flex; align-items: center; gap: 8px; }
.tdw-phase-chip { display: inline-flex; align-items: center; height: 24px; padding: 0 8px; border-radius: 7px; color: var(--tdw-muted); background: var(--tdw-panel-2); font-size: 10px; font-weight: 700; letter-spacing: .05em; }

/* Stats */
.tdw-stat-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 11px; margin-bottom: 16px; }
.tdw-stat { position: relative; overflow: hidden; padding: 14px 16px 13px; border: 1px solid var(--tdw-border); border-radius: 12px; background: var(--tdw-panel); }
.tdw-stat::before { content: ''; position: absolute; left: 0; top: 0; bottom: 0; width: 3px; background: var(--tdw-border-strong); }
.tdw-stat span { display: block; color: var(--tdw-muted); font-size: 10.5px; font-weight: 650; letter-spacing: .02em; }
.tdw-stat strong { display: block; margin-top: 4px; font-size: 27px; line-height: 1.15; font-weight: 800; letter-spacing: -.04em; }
.tdw-stat--warning::before { background: var(--tdw-warn); }
.tdw-stat--info::before { background: var(--tdw-accent); }
.tdw-stat--success::before { background: var(--tdw-ok); }
.tdw-stat--danger::before { background: var(--tdw-danger); }

/* Tables and library */
.tdw-table-panel { overflow: hidden; }
.tdw-table-wrap { overflow-x: auto; }
.tdw-table { min-width: 1040px; }
.tdw-table__head, .tdw-table__row { display: grid; grid-template-columns: minmax(240px, 2.2fr) minmax(96px, .8fr) minmax(96px, .8fr) minmax(108px, .8fr) 142px minmax(210px, 1.5fr); align-items: center; gap: 12px; padding: 0 16px; }
.tdw-table__head { min-height: 34px; border-top: 1px solid var(--tdw-border); border-bottom: 1px solid var(--tdw-border); background: var(--tdw-panel-2); color: var(--tdw-muted); font-size: 10px; font-weight: 700; letter-spacing: .06em; }
.tdw-table__row { min-height: 68px; border-bottom: 1px solid var(--tdw-border); }
.tdw-table__row:last-child { border-bottom: 0; }
.tdw-table__row:hover { background: color-mix(in srgb, var(--tdw-accent) 3%, transparent); }
.tdw-book-cell { display: flex; align-items: center; gap: 11px; min-width: 0; }
.tdw-book-cover { flex: 0 0 auto; width: 34px; height: 42px; display: grid; place-items: center; border-radius: 7px; color: #fff; font-size: 16px; font-weight: 800; background: linear-gradient(145deg, color-mix(in srgb, var(--tdw-accent) 78%, #fff), var(--tdw-accent)); box-shadow: 0 4px 9px color-mix(in srgb, var(--tdw-accent) 16%, transparent); }
.tdw-book-cell__text { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
.tdw-book-cell__text strong { overflow: hidden; font-size: 12.5px; font-weight: 700; text-overflow: ellipsis; white-space: nowrap; }
.tdw-book-cell__text small { overflow: hidden; color: var(--tdw-muted); font-size: 10.5px; text-overflow: ellipsis; white-space: nowrap; }
.tdw-stacked-cell { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.tdw-stacked-cell span { overflow: hidden; font-size: 12px; font-weight: 600; text-overflow: ellipsis; white-space: nowrap; }
.tdw-stacked-cell small { color: var(--tdw-muted); font-size: 10.5px; }
.tdw-table__status { display: flex; flex-direction: column; align-items: flex-start; gap: 4px; }
.tdw-table__status small { color: var(--tdw-muted); font-size: 10px; }
.tdw-row-actions { display: flex; align-items: center; flex-wrap: wrap; gap: 2px; }
.tdw-library-foot { display: flex; justify-content: flex-end; margin-top: 14px; }
.tdw-library-foot .tdw-badge { color: var(--tdw-muted); background: transparent; font-weight: 500; }

/* Loading, empty, fields */
.tdw-loading { display: flex; align-items: center; justify-content: center; gap: 9px; padding: 44px 20px; color: var(--tdw-muted); font-size: 12px; }
.tdw-loading-panel { padding: 0; }
.tdw-spinner { width: 18px; height: 18px; flex: 0 0 auto; display: inline-block; border-radius: 50%; border: 2px solid color-mix(in srgb, currentColor 22%, transparent); border-top-color: currentColor; animation: tdw-spin .75s linear infinite; }
.tdw-spinner--tiny { width: 12px; height: 12px; border-width: 1.5px; }
@keyframes tdw-spin { to { transform: rotate(360deg); } }
.tdw-empty { display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 44px 22px; text-align: center; }
.tdw-empty__icon { width: 58px; height: 58px; display: grid; place-items: center; margin-bottom: 13px; border-radius: 17px; color: var(--tdw-accent); background: color-mix(in srgb, var(--tdw-accent) 9%, transparent); }
.tdw-empty strong { font-size: 15px; font-weight: 750; }
.tdw-empty p { max-width: 480px; margin-top: 7px !important; color: var(--tdw-muted); font-size: 12px; line-height: 1.75; }
.tdw-empty__action { margin-top: 16px; }
.tdw-field { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.tdw-field__label { color: var(--tdw-text); font-size: 11.5px; font-weight: 650; }
.tdw-field__label em { margin-left: 2px; color: var(--tdw-danger); font-style: normal; }
.tdw-field__hint { color: var(--tdw-muted); font-size: 10.5px; line-height: 1.5; }
.tdw-field__error, .tdw-form-error { color: var(--tdw-danger); font-size: 11px; line-height: 1.5; }
.tdw-form-error { margin-top: 6px !important; }
.tdw-input { width: 100%; height: 36px; padding: 0 10px; border: 1px solid var(--tdw-border-strong); border-radius: 8px; background: var(--tdw-base); color: var(--tdw-text); font-size: 12.5px; outline: none; transition: border-color .15s ease, box-shadow .15s ease; }
.tdw-input:hover { border-color: color-mix(in srgb, var(--tdw-accent) 32%, var(--tdw-border-strong)); }
.tdw-input:focus { border-color: var(--tdw-accent); box-shadow: 0 0 0 3px color-mix(in srgb, var(--tdw-accent) 12%, transparent); }
.tdw-input::placeholder { color: color-mix(in srgb, var(--tdw-muted) 78%, transparent); }
select.tdw-input { cursor: pointer; }
.tdw-check { display: flex; align-items: flex-start; gap: 8px; margin-top: 17px; color: var(--tdw-text); font-size: 12px; line-height: 1.6; cursor: pointer; }
.tdw-check input { margin: 2px 0 0; width: 15px; height: 15px; accent-color: var(--tdw-accent); }
.tdw-check span { min-width: 0; }
.tdw-form-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 18px; padding-top: 16px; border-top: 1px solid var(--tdw-border); }
.tdw-code { padding: 2px 6px; border-radius: 5px; background: var(--tdw-panel-2); color: var(--tdw-muted); font-family: ui-monospace, SFMono-Regular, Consolas, monospace; font-size: 10.5px; }

/* Upload */
.tdw-upload-layout { display: grid; grid-template-columns: minmax(0, 1fr) 310px; gap: 16px; align-items: start; }
.tdw-upload-main { padding: 18px 20px 20px; }
.tdw-dropzone { position: relative; display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 158px; padding: 20px; border: 1.5px dashed var(--tdw-border-strong); border-radius: 13px; background: color-mix(in srgb, var(--tdw-panel-2) 50%, transparent); text-align: center; cursor: pointer; transition: border-color .16s ease, background .16s ease; }
.tdw-dropzone:hover, .tdw-dropzone.is-dragging { border-color: var(--tdw-accent); background: color-mix(in srgb, var(--tdw-accent) 5%, transparent); }
.tdw-dropzone.has-file { border-style: solid; border-color: color-mix(in srgb, var(--tdw-accent) 34%, var(--tdw-border)); background: color-mix(in srgb, var(--tdw-accent) 5%, transparent); }
.tdw-dropzone.has-error { border-color: var(--tdw-danger); }
.tdw-dropzone__mark { width: 48px; height: 48px; display: grid; place-items: center; margin-bottom: 9px; border-radius: 14px; color: var(--tdw-accent); background: color-mix(in srgb, var(--tdw-accent) 10%, transparent); }
.tdw-dropzone strong { max-width: 100%; overflow: hidden; font-size: 13px; font-weight: 700; text-overflow: ellipsis; white-space: nowrap; }
.tdw-dropzone small { margin-top: 4px; color: var(--tdw-muted); font-size: 11px; }
.tdw-dropzone__action { margin-top: 10px; color: var(--tdw-accent); font-size: 11.5px; font-weight: 700; }
.tdw-file-input { display: none; }
.tdw-form-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; margin-top: 18px; }
.tdw-span-2 { grid-column: span 2; }
.tdw-upload-aside { display: flex; flex-direction: column; gap: 14px; }
.tdw-side-card { padding: 18px; }
.tdw-side-card__icon { width: 38px; height: 38px; display: grid; place-items: center; margin-bottom: 12px; border-radius: 11px; color: var(--tdw-accent); background: color-mix(in srgb, var(--tdw-accent) 10%, transparent); }
.tdw-side-card h3 { margin: 0 0 10px; font-size: 14px; font-weight: 750; }
.tdw-side-card p { color: var(--tdw-muted); font-size: 11.5px; line-height: 1.75; }
.tdw-side-card--quiet { background: color-mix(in srgb, var(--tdw-panel-2) 52%, var(--tdw-panel)); }
.tdw-check-list { display: flex; flex-direction: column; gap: 10px; margin: 0; padding: 0; list-style: none; }
.tdw-check-list li { position: relative; padding-left: 15px; color: var(--tdw-muted); font-size: 11.5px; line-height: 1.65; }
.tdw-check-list li::before { content: ''; position: absolute; left: 1px; top: 7px; width: 5px; height: 5px; border-radius: 50%; background: var(--tdw-accent); }

/* Status */
.tdw-status-layout { display: grid; grid-template-columns: minmax(0, 1.5fr) minmax(310px, .85fr); gap: 16px; align-items: start; }
.tdw-status-main { padding-bottom: 20px; overflow: hidden; }
.tdw-status-main .tdw-panel-heading { padding-bottom: 12px; }
.tdw-def-list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); margin: 0 20px; border: 1px solid var(--tdw-border); border-radius: 10px; overflow: hidden; background: var(--tdw-panel-2); }
.tdw-def-list > div { min-width: 0; padding: 10px 12px; border-bottom: 1px solid var(--tdw-border); }
.tdw-def-list > div:nth-child(odd):not(.tdw-def-list__wide) { border-right: 1px solid var(--tdw-border); }
.tdw-def-list__wide { grid-column: 1 / -1; }
.tdw-def-list > div:last-child { border-bottom: 0; }
.tdw-def-list dt { color: var(--tdw-muted); font-size: 10px; font-weight: 650; letter-spacing: .03em; }
.tdw-def-list dd { margin: 3px 0 0; color: var(--tdw-text); font-size: 12px; line-height: 1.55; }
.tdw-break { overflow-wrap: anywhere; }
.tdw-file-note { display: flex; gap: 12px; align-items: flex-start; margin: 16px 20px 0; padding: 12px 14px; border: 1px solid var(--tdw-border); border-radius: 10px; background: var(--tdw-base); }
.tdw-file-note > span { flex: 0 0 auto; padding: 3px 6px; border-radius: 5px; color: var(--tdw-accent); background: color-mix(in srgb, var(--tdw-accent) 10%, transparent); font-size: 9px; font-weight: 800; letter-spacing: .08em; }
.tdw-file-note p { color: var(--tdw-muted); font-size: 11px; line-height: 1.65; }
.tdw-status-side { display: flex; flex-direction: column; gap: 14px; }
.tdw-status-card { padding: 18px; --tdw-tone: var(--tdw-accent); }
.tdw-tone-info { --tdw-tone: var(--tdw-accent); }
.tdw-tone-warning { --tdw-tone: var(--tdw-warn); }
.tdw-tone-success { --tdw-tone: var(--tdw-ok); }
.tdw-tone-danger { --tdw-tone: var(--tdw-danger); }
.tdw-status-card .tdw-eyebrow { color: var(--tdw-tone); }
.tdw-status-card__row { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-top: 4px; }
.tdw-status-card__row strong { font-size: 22px; font-weight: 800; letter-spacing: -.025em; }
.tdw-status-card__hint { margin-top: 7px !important; color: var(--tdw-muted); font-size: 11.5px; line-height: 1.65; }
.tdw-task-box { margin-top: 14px; padding: 12px; border: 1px solid var(--tdw-border); border-radius: 10px; background: var(--tdw-base); }
.tdw-task-box__head { display: flex; justify-content: space-between; gap: 8px; margin-bottom: 8px; color: var(--tdw-muted); font-size: 10.5px; }
.tdw-task-box__meta { margin-top: 7px; color: var(--tdw-muted); font-size: 10px; }
.tdw-progress { height: 6px; overflow: hidden; border-radius: 99px; background: var(--tdw-panel-2); }
.tdw-progress span { display: block; height: 100%; border-radius: inherit; background: var(--tdw-accent); transition: width .25s ease; }
.tdw-progress--success span { background: var(--tdw-ok); }
.tdw-progress--danger span { background: var(--tdw-danger); }
.tdw-parse-result { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; margin-top: 14px; }
.tdw-parse-result > div { padding: 9px 7px; border: 1px solid var(--tdw-border); border-radius: 9px; background: var(--tdw-base); text-align: center; }
.tdw-parse-result strong { display: block; font-size: 18px; line-height: 1.2; }
.tdw-parse-result span { color: var(--tdw-muted); font-size: 10px; }
.tdw-warning-list { display: flex; flex-direction: column; gap: 6px; margin-top: 12px; }
.tdw-warning-list p { display: flex; align-items: flex-start; gap: 6px; color: var(--tdw-warn); font-size: 10.5px; line-height: 1.55; }
.tdw-status-card__actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 16px; }
.tdw-next-card { padding: 18px; }
.tdw-next-card h3 { margin: 0 0 12px; font-size: 14px; font-weight: 750; }
.tdw-next-list { display: flex; flex-direction: column; gap: 12px; margin: 0 0 16px; padding: 0; list-style: none; }
.tdw-next-list li { display: flex; align-items: flex-start; gap: 10px; }
.tdw-next-dot { flex: 0 0 auto; width: 9px; height: 9px; margin-top: 4px; border: 2px solid var(--tdw-border-strong); border-radius: 50%; background: var(--tdw-panel); }
.tdw-next-list li.is-done .tdw-next-dot { border-color: var(--tdw-ok); background: var(--tdw-ok); }
.tdw-next-list li.is-active .tdw-next-dot { border-color: var(--tdw-accent); box-shadow: 0 0 0 3px color-mix(in srgb, var(--tdw-accent) 12%, transparent); }
.tdw-next-list strong { display: block; font-size: 11.5px; font-weight: 650; }
.tdw-next-list p { margin-top: 2px !important; color: var(--tdw-muted); font-size: 10.5px; line-height: 1.5; }

/* Chapters */
.tdw-chapter-layout { display: grid; grid-template-columns: 290px minmax(0, 1fr); gap: 16px; align-items: start; }
.tdw-chapter-nav { position: sticky; top: 12px; max-height: calc(100vh - 150px); display: flex; flex-direction: column; overflow: hidden; }
.tdw-chapter-nav .tdw-panel-heading { padding-bottom: 10px; }
.tdw-chapter-list { flex: 1 1 auto; min-height: 0; overflow-y: auto; padding: 4px 8px 12px; border-top: 1px solid var(--tdw-border); }
.tdw-chapter-item { display: flex; align-items: flex-start; gap: 7px; width: 100%; padding: 7px 8px; border: 0; border-radius: 7px; background: transparent; color: var(--tdw-muted); text-align: left; cursor: pointer; transition: background .14s ease, color .14s ease; }
.tdw-chapter-item:hover { background: var(--tdw-panel-2); color: var(--tdw-text); }
.tdw-chapter-item.is-active { background: color-mix(in srgb, var(--tdw-accent) 10%, transparent); color: var(--tdw-accent); }
.tdw-chapter-type { flex: 0 0 auto; display: inline-flex; align-items: center; justify-content: center; width: 20px; height: 20px; margin-top: 1px; border-radius: 5px; font-size: 9px; font-weight: 750; color: var(--tdw-accent); background: color-mix(in srgb, var(--tdw-accent) 10%, transparent); }
.tdw-chapter-type--unit { color: var(--tdw-warn); background: color-mix(in srgb, var(--tdw-warn) 11%, transparent); }
.tdw-chapter-type--section { color: var(--tdw-ok); background: color-mix(in srgb, var(--tdw-ok) 10%, transparent); }
.tdw-chapter-item__text { flex: 1 1 auto; min-width: 0; font-size: 11.5px; font-weight: 550; line-height: 1.45; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.tdw-chapter-main { min-width: 0; overflow: hidden; }
.tdw-chapter-head { padding: 18px 22px 15px; border-bottom: 1px solid var(--tdw-border); }
.tdw-chapter-head h2 { margin: 0; font-size: 21px; font-weight: 750; letter-spacing: -.02em; line-height: 1.35; }
.tdw-chapter-meta { margin-top: 5px !important; color: var(--tdw-muted); font-size: 11px; }
.tdw-page-images { display: flex; flex-direction: column; gap: 16px; max-height: min(70vh, 820px); overflow-y: auto; padding: 18px 22px; background: color-mix(in srgb, var(--tdw-panel-2) 30%, transparent); }
.tdw-page-image { margin: 0; }
.tdw-page-image figcaption { margin-bottom: 6px; color: var(--tdw-muted); font-size: 10.5px; font-weight: 650; }
.tdw-page-image a { display: block; max-width: 960px; }
.tdw-page-image img { display: block; width: 100%; height: auto; border: 1px solid var(--tdw-border); border-radius: 8px; background: #fff; box-shadow: 0 8px 22px rgba(15, 23, 42, .08); }
.tdw-fragment-scroll { max-height: min(62vh, 740px); overflow-y: auto; padding: 10px 22px 14px; }
.tdw-fragment { padding: 12px 0; border-bottom: 1px solid var(--tdw-border); }
.tdw-fragment:last-child { border-bottom: 0; }
.tdw-fragment__meta { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 5px; color: var(--tdw-muted); font-size: 10px; }
.tdw-fragment p { white-space: pre-wrap; color: var(--tdw-text); font-size: 12.5px; line-height: 1.8; }
.tdw-chapter-footer { display: flex; align-items: center; justify-content: space-between; gap: 14px; padding: 13px 20px; border-top: 1px solid var(--tdw-border); background: var(--tdw-panel); }
.tdw-chapter-footer__label { min-width: 0; overflow: hidden; color: var(--tdw-muted); font-size: 11px; text-overflow: ellipsis; white-space: nowrap; }
.tdw-plan-inline { padding: 22px 22px 30px; border-top: 1px solid var(--tdw-border); background: var(--tdw-panel); scroll-margin-top: 12px; }
.tdw-plan-inline__head { margin-bottom: 13px; }
.tdw-plan-inline__head h2 { margin: 0; font-size: 21px; font-weight: 750; letter-spacing: -.025em; }
.tdw-plan-toolbar { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; margin: 12px 0; }
.tdw-plan-toolbar__note { color: var(--tdw-muted); font-size: 10.5px; }
.tdw-plan-toolbar__actions { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; }
.tdw-plan-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(265px, 1fr)); gap: 13px; align-items: stretch; }
.tdw-plan-card { position: relative; display: flex; flex-direction: column; min-width: 0; padding: 17px 17px 15px; border-top: 4px solid var(--tdw-accent); overflow: visible; }
.tdw-plan-card:nth-child(2) { border-top-color: #d69a37; }
.tdw-plan-card:nth-child(3) { border-top-color: #1c9a6c; }
.tdw-plan-card.is-selected { border-color: color-mix(in srgb, var(--tdw-accent) 45%, var(--tdw-border)); box-shadow: 0 0 0 2px color-mix(in srgb, var(--tdw-accent) 30%, transparent); }
.tdw-plan-card__top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.tdw-plan-card__index { color: color-mix(in srgb, var(--tdw-muted) 45%, transparent); font-size: 24px; font-weight: 800; line-height: 1; letter-spacing: -.06em; }
.tdw-plan-card__selected { display: inline-flex; align-self: flex-start; align-items: center; gap: 4px; margin-top: 9px; padding: 2px 8px; border: 0; border-radius: 999px; color: var(--tdw-ok); background: color-mix(in srgb, var(--tdw-ok) 9%, var(--tdw-panel)); font-size: 10px; font-weight: 750; }
.tdw-plan-card h2 { margin: 11px 0 0; font-size: 18px; line-height: 1.4; font-weight: 750; letter-spacing: -.02em; }
.tdw-plan-card__summary { margin: 8px 0 0 !important; color: var(--tdw-muted); font-size: 13px; line-height: 1.75; }
.tdw-plan-card__meta { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 12px; padding: 8px 0; border-top: 1px solid var(--tdw-border); border-bottom: 1px solid var(--tdw-border); color: var(--tdw-muted); font-size: 11px; }
.tdw-plan-card__objective { flex: 1 1 auto; margin-top: 12px; }
.tdw-plan-card__objective strong { display: block; margin-bottom: 5px; color: var(--tdw-text); font-size: 12px; font-weight: 700; }
.tdw-plan-card__objective p { margin: 4px 0 0 !important; color: var(--tdw-muted); font-size: 12.5px; line-height: 1.65; }
.tdw-plan-card__actions { display: flex; gap: 7px; margin-top: 14px; }
.tdw-plan-card__actions .tdw-btn { flex: 1 1 0; min-width: 0; padding-left: 7px; padding-right: 7px; }
.tdw-plan-card__actions .tdw-btn__label { overflow: hidden; text-overflow: ellipsis; }
.tdw-plan-detail-wrap { scroll-margin-top: 12px; }
.tdw-plan-expanded { margin-top: 16px; padding: 20px 22px 24px; font-size: 14px; }
.tdw-plan-detail__meta { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; color: var(--tdw-muted); font-size: 12.5px; }
.tdw-plan-detail__spacer { flex: 1 1 auto; }
.tdw-plan-detail__summary { margin-top: 12px !important; color: var(--tdw-text); font-size: 14px; line-height: 1.8; }
.tdw-plan-expanded h3 { margin: 24px 0 12px; padding-bottom: 7px; border-bottom: 1px solid var(--tdw-border); font-size: 16px; font-weight: 750; letter-spacing: -.01em; }
.tdw-objective-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 18px; }
.tdw-objective-grid > div > strong { display: block; margin-bottom: 7px; color: var(--tdw-text); font-size: 13.5px; }
.tdw-objective-grid ul { display: flex; flex-direction: column; gap: 7px; margin: 0 0 14px; padding-left: 19px; }
.tdw-objective-grid li { color: var(--tdw-text); font-size: 14px; line-height: 1.75; }
.tdw-process-table { overflow-x: auto; border: 1px solid var(--tdw-border); border-radius: 10px; }
.tdw-process-row { display: grid; grid-template-columns: 92px 54px minmax(150px, 1fr) minmax(150px, 1fr) minmax(150px, 1fr); min-width: 860px; gap: 9px; padding: 10px 12px; border-bottom: 1px solid var(--tdw-border); font-size: 13px; line-height: 1.7; }
.tdw-process-row:last-child { border-bottom: 0; }
.tdw-process-row > span { color: var(--tdw-muted); }
.tdw-process-row strong { color: var(--tdw-text); font-weight: 650; }
.tdw-process-row span, .tdw-process-row strong { overflow-wrap: anywhere; }
.tdw-process-row--head { background: var(--tdw-panel-2); font-weight: 700; }
.tdw-process-row--head > span { color: var(--tdw-text); }
.tdw-video-links { display: flex; flex-direction: column; gap: 7px; }
.tdw-video-links a { display: flex; align-items: center; gap: 8px; padding: 8px 10px; border: 1px solid var(--tdw-border); border-radius: 8px; color: var(--tdw-accent); font-size: 13px; font-weight: 600; background: var(--tdw-base); }
.tdw-video-links small { color: var(--tdw-muted); font-size: 11px; }
.tdw-empty-hint { color: var(--tdw-muted); font-size: 13px; }
.tdw-plan-collection { display: flex; justify-content: flex-end; margin-top: 14px; }

/* Lesson plan editor */
.tdw-plan-editor { margin-top: 16px; padding: 22px 24px 24px; }
.tdw-plan-editor__head { display: flex; align-items: flex-start; justify-content: space-between; gap: 18px; flex-wrap: wrap; margin-bottom: 12px; }
.tdw-plan-editor__head h2 { margin: 0; font-size: 22px; font-weight: 800; letter-spacing: -.025em; }
.tdw-plan-editor__head p { max-width: 520px; margin-top: 4px !important; color: var(--tdw-muted); font-size: 12.5px; line-height: 1.75; }
.tdw-plan-editor__section { margin-top: 20px; }
.tdw-plan-editor__section h3 { margin: 0 0 12px; padding-bottom: 7px; border-bottom: 1px solid var(--tdw-border); font-size: 15px; font-weight: 750; letter-spacing: -.01em; }
.tdw-plan-editor .tdw-input { font-size: 13px; }
.tdw-textarea { height: auto; min-height: 78px; padding: 8px 10px; line-height: 1.65; resize: vertical; }
.tdw-editor-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
.tdw-editor-grid--three { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.tdw-editor-grid--stage { grid-template-columns: minmax(0, 1.4fr) minmax(100px, .6fr); }
.tdw-editor-stages { display: flex; flex-direction: column; gap: 12px; margin-bottom: 12px; }
.tdw-editor-stage { padding: 14px; border: 1px solid var(--tdw-border); border-radius: 11px; background: var(--tdw-panel-2); }
.tdw-editor-stage__head { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 10px; }
.tdw-editor-stage__head strong { font-size: 13px; font-weight: 750; }
.tdw-plan-editor__actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 20px; padding-top: 16px; border-top: 1px solid var(--tdw-border); }

/* Toasts */
.tdw-toasts { position: absolute; right: 18px; bottom: 18px; z-index: 30; display: flex; flex-direction: column; align-items: flex-end; gap: 8px; pointer-events: none; }
.tdw-toast { display: flex; align-items: center; gap: 8px; max-width: 420px; padding: 9px 10px 9px 11px; border: 1px solid var(--tdw-border-strong); border-radius: 10px; color: var(--tdw-text); background: var(--tdw-overlay); font-size: 12px; line-height: 1.5; box-shadow: 0 10px 28px color-mix(in srgb, var(--tdw-text) 12%, transparent); pointer-events: auto; animation: tdw-toast-in .18s ease-out; }
.tdw-toast__icon { flex: 0 0 auto; display: inline-flex; color: var(--tdw-accent); }
.tdw-toast--success .tdw-toast__icon { color: var(--tdw-ok); }
.tdw-toast--error .tdw-toast__icon { color: var(--tdw-danger); }
.tdw-toast--warning .tdw-toast__icon { color: var(--tdw-warn); }
.tdw-toast__close { flex: 0 0 auto; width: 24px; height: 24px; margin-left: 4px; padding: 0; border: 0; border-radius: 6px; color: var(--tdw-muted); background: transparent; font-size: 18px; line-height: 1; cursor: pointer; }
.tdw-toast__close:hover { background: var(--tdw-panel-2); color: var(--tdw-text); }
@keyframes tdw-toast-in { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }

@media (prefers-reduced-motion: reduce) {
  .tdw-root *, .tdw-root *::before, .tdw-root *::after { animation: none !important; transition: none !important; }
}

/* Responsive */
@media (max-width: 1200px) {
  .tdw-upload-layout, .tdw-status-layout { grid-template-columns: 1fr; }
  .tdw-upload-aside { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .tdw-status-side { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); align-items: start; }
}
@media (max-width: 980px) {
  .tdw-chapter-layout { grid-template-columns: 1fr; }
  .tdw-chapter-nav { position: static; max-height: 270px; }
  .tdw-stat-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .tdw-brand-copy small { display: none; }
  .tdw-editor-grid, .tdw-editor-grid--three, .tdw-editor-grid--stage { grid-template-columns: 1fr; }
  .tdw-plan-editor .tdw-span-2 { grid-column: span 1; }
}
@media (max-width: 760px) {
  .tdw-header { padding: 0 12px; gap: 8px; }
  .tdw-brand-copy { display: none; }
  .tdw-nav { margin-left: 0; }
  .tdw-connection { font-size: 10px; }
  .tdw-connection-banner, .tdw-page { padding-left: 14px; padding-right: 14px; }
  .tdw-page { padding-top: 18px; }
  .tdw-pagehead { align-items: flex-start; flex-direction: column; }
  .tdw-pagehead__actions { justify-content: flex-start; width: 100%; }
  .tdw-upload-aside, .tdw-status-side { display: flex; }
  .tdw-form-grid { grid-template-columns: 1fr; }
  .tdw-span-2 { grid-column: span 1; }
  .tdw-objective-grid { grid-template-columns: 1fr; }
  .tdw-def-list { grid-template-columns: 1fr; }
  .tdw-def-list > div:nth-child(odd):not(.tdw-def-list__wide) { border-right: 0; }
  .tdw-chapter-footer { align-items: flex-start; flex-direction: column; }
  .tdw-chapter-footer .tdw-btn { width: 100%; }
  .tdw-plan-card__actions { flex-direction: column; }
  .tdw-toasts { left: 12px; right: 12px; bottom: 12px; align-items: stretch; }
  .tdw-toast { max-width: none; }
}
`
