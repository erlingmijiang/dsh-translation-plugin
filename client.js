// dsh-translation-plugin — browser half.
// Loaded through the vendored cordis Loader module table
// (window.__ModuleLoader__.load), factory body is plain CJS.
//
// Registers two slots:
//   sidebar.panellist : the left-rail icon (id = PANEL_ID)
//   main              : the page shown when that icon is active (key = PANEL_ID)
//
// Configuration lives in localStorage; the model is never configured here —
// the host half always calls DSH's own default model.
(function (root) {
  if (!root || !root.__ModuleLoader__ || typeof root.__ModuleLoader__.load !== 'function') return;
  root.__ModuleLoader__.load({
    id: 'dsh-translation-plugin',
    factory: function (require) {
      var module = { exports: {} };
      var exports = module.exports;
      Object.defineProperty(exports, Symbol.toStringTag, { value: 'Module' });

      var React = require('react');
      var h = React.createElement;
      var useState = React.useState;
      var useEffect = React.useEffect;
      var useMemo = React.useMemo;
      var useCallback = React.useCallback;

      var PANEL_ID = 'dsh-translation-plugin';
      var STORAGE_KEY = 'dsh-translation.config.v1';
      var API = '/__dsh-translation/api';

      var LANGUAGES = [
        { code: 'zh', name: '中文' },
        { code: 'en', name: 'English' },
        { code: 'ja', name: '日本語' },
        { code: 'ko', name: '한국어' },
        { code: 'fr', name: 'Français' },
        { code: 'de', name: 'Deutsch' },
        { code: 'es', name: 'Español' },
        { code: 'ru', name: 'Русский' },
        { code: 'pt', name: 'Português' },
        { code: 'it', name: 'Italiano' },
        { code: 'ar', name: 'العربية' },
        { code: 'vi', name: 'Tiếng Việt' }
      ];
      var LANG_NAMES = {};
      for (var li = 0; li < LANGUAGES.length; li += 1) LANG_NAMES[LANGUAGES[li].code] = LANGUAGES[li].name;

      var DEFAULT_CONFIG = {
        languageA: 'zh',
        languageB: 'en',
        glossary: []
      };

      // ── config persistence ────────────────────────────────────────────
      /**
       * 只保留语种与术语表。旧版本存在同一份 localStorage 里的
       * provider/model/baseUrl/apiKey/enableThinking 一律丢弃：模型改由
       * DSH 默认模型提供，插件不再保存任何凭据。
       */
      function normalizeConfig(input) {
        var next = Object.assign({}, DEFAULT_CONFIG);
        if (input && typeof input.languageA === 'string' && input.languageA) next.languageA = input.languageA;
        if (input && typeof input.languageB === 'string' && input.languageB) next.languageB = input.languageB;
        // A === B 等于让模型「把英文翻成英文」，是旧版返回原文的根因。
        if (next.languageA === next.languageB) next.languageB = next.languageA === 'zh' ? 'en' : 'zh';
        next.glossary = Array.isArray(input && input.glossary) ? input.glossary : [];
        return next;
      }

      function readConfig() {
        try {
          var raw = root.localStorage && root.localStorage.getItem(STORAGE_KEY);
          if (!raw) return Object.assign({}, DEFAULT_CONFIG);
          return normalizeConfig(JSON.parse(raw));
        } catch (e) {
          return Object.assign({}, DEFAULT_CONFIG);
        }
      }

      function writeConfig(config) {
        try {
          root.localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
        } catch (e) { /* storage may be unavailable */ }
      }

      function callApi(body) {
        return fetch(API, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(body)
        }).then(function (res) {
          return res.json().catch(function () { return {}; }).then(function (data) {
            if (!res.ok || (data && data.error)) {
              throw new Error((data && data.error) || ('请求失败 ' + res.status));
            }
            return data;
          });
        });
      }

      // ── styles ───────────────────────────────────────────────────────
      var STYLE_ID = 'dsh-translation-plugin/styles';
      function injectStyles() {
        if (typeof document === 'undefined') return;
        if (document.getElementById(STYLE_ID)) return;
        var el = document.createElement('style');
        el.id = STYLE_ID;
        el.dataset.plugin = 'dsh-translation-plugin';
        el.textContent = [
          '.dsh-tr-page{display:flex;flex-direction:column;height:100%;min-height:0;background:var(--dsw-alias-bg-layer-1,#1a1a1a);color:var(--dsw-alias-label-primary,#eee);font-family:inherit}',
          '.dsh-tr-head{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 20px;border-bottom:1px solid var(--dsw-alias-border-l2,#333)}',
          '.dsh-tr-title{font-size:16px;font-weight:600;letter-spacing:.01em}',
          '.dsh-tr-iconbtn{display:inline-flex;align-items:center;justify-content:center;width:34px;height:34px;border-radius:9px;border:1px solid transparent;background:transparent;color:var(--dsw-alias-label-secondary,#aaa);cursor:pointer;transition:background .15s,color .15s,border-color .15s;padding:0}',
          '.dsh-tr-iconbtn:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(255,255,255,.07));color:var(--dsw-alias-label-primary,#fff);border-color:var(--dsw-alias-border-l2,#333)}',
          '.dsh-tr-body{flex:1;display:flex;flex-direction:column;gap:14px;padding:18px 20px 20px;min-height:0;overflow:auto}',
          '.dsh-tr-langbar{display:flex;align-items:center;justify-content:center;gap:12px;flex:none}',
          '.dsh-tr-lang{padding:6px 14px;border-radius:999px;background:var(--dsw-alias-bg-layer-2,rgba(255,255,255,.04));border:1px solid var(--dsw-alias-border-l2,#333);font-size:13px;font-weight:500;white-space:nowrap}',
          '.dsh-tr-swap{display:inline-flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:50%;border:none;background:var(--dsw-alias-button-primary-fill,#4d6bfe);color:#fff;cursor:pointer;padding:0;transition:transform .2s}',
          '.dsh-tr-swap:hover{transform:rotate(180deg)}',
          '.dsh-tr-panels{flex:1;display:flex;gap:14px;min-height:280px}',
          '.dsh-tr-panel{flex:1;display:flex;flex-direction:column;min-width:0;border-radius:12px;background:var(--dsw-alias-bg-layer-2,rgba(255,255,255,.03));border:1px solid var(--dsw-alias-border-l2,#333);overflow:hidden}',
          '.dsh-tr-phead{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:9px 12px;border-bottom:1px solid var(--dsw-alias-border-l2,#333);font-size:12px;color:var(--dsw-alias-label-secondary,#aaa);flex:none}',
          '.dsh-tr-textarea{flex:1;width:100%;box-sizing:border-box;padding:14px;border:none;outline:none;resize:none;background:transparent;color:inherit;font-size:14px;line-height:1.65;font-family:inherit}',
          '.dsh-tr-textarea::placeholder{color:var(--dsw-alias-label-tertiary,#777)}',
          '.dsh-tr-out{flex:1;padding:14px;font-size:14px;line-height:1.65;white-space:pre-wrap;word-break:break-word;overflow:auto}',
          '.dsh-tr-out.is-muted{color:var(--dsw-alias-label-tertiary,#777)}',
          '.dsh-tr-out.is-error{color:var(--dsw-alias-state-error-primary,#ff5d5d)}',
          '.dsh-tr-mini{display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:6px;border:none;background:transparent;color:var(--dsw-alias-label-secondary,#aaa);cursor:pointer;padding:0}',
          '.dsh-tr-mini:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(255,255,255,.08));color:var(--dsw-alias-label-primary,#fff)}',
          '.dsh-tr-run{align-self:center;flex:none;padding:10px 30px;border-radius:10px;border:none;background:var(--dsw-alias-button-primary-fill,#4d6bfe);color:#fff;font-size:14px;font-weight:600;cursor:pointer;transition:opacity .15s,filter .15s}',
          '.dsh-tr-run:hover:not(:disabled){filter:brightness(1.08)}',
          '.dsh-tr-run:disabled{opacity:.45;cursor:not-allowed}',
          '.dsh-tr-overlay{position:fixed;inset:0;z-index:1200;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.55);backdrop-filter:blur(2px)}',
          '.dsh-tr-modal{display:flex;flex-direction:column;width:min(600px,calc(100vw - 32px));max-height:min(82vh,760px);border-radius:16px;background:var(--dsw-alias-bg-layer-1,#1a1a1a);border:1px solid var(--dsw-alias-border-l3,#3a3a3a);box-shadow:0 24px 64px rgba(0,0,0,.45);overflow:hidden}',
          '.dsh-tr-mhead{display:flex;align-items:center;justify-content:space-between;padding:16px 20px;border-bottom:1px solid var(--dsw-alias-border-l2,#333);flex:none}',
          '.dsh-tr-mtitle{font-size:15px;font-weight:600}',
          '.dsh-tr-mbody{flex:1;overflow:auto;padding:18px 20px;display:flex;flex-direction:column;gap:20px}',
          '.dsh-tr-sec{display:flex;flex-direction:column;gap:10px}',
          '.dsh-tr-sec-title{font-size:12px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:var(--dsw-alias-label-secondary,#aaa)}',
          '.dsh-tr-grid2{display:grid;grid-template-columns:1fr 1fr;gap:10px}',
          '.dsh-tr-field{display:flex;flex-direction:column;gap:5px;min-width:0}',
          '.dsh-tr-label{font-size:12px;color:var(--dsw-alias-label-secondary,#aaa)}',
          '.dsh-tr-input,.dsh-tr-select{width:100%;box-sizing:border-box;padding:8px 10px;border-radius:8px;border:1px solid var(--dsw-alias-border-l2,#333);background:var(--dsw-alias-bg-layer-2,rgba(255,255,255,.04));color:inherit;font-size:13px;outline:none;font-family:inherit}',
          '.dsh-tr-input:focus,.dsh-tr-select:focus{border-color:var(--dsw-alias-brand-primary,#4d6bfe)}',
          '.dsh-tr-row{display:flex;align-items:center;justify-content:space-between;gap:12px}',
          '.dsh-tr-switch{position:relative;width:40px;height:22px;border-radius:11px;background:var(--dsw-alias-bg-layer-3,rgba(255,255,255,.16));cursor:pointer;transition:background .18s;flex:none;border:none;padding:0}',
          '.dsh-tr-switch.on{background:var(--dsw-alias-button-primary-fill,#4d6bfe)}',
          '.dsh-tr-knob{position:absolute;top:2px;left:2px;width:18px;height:18px;border-radius:50%;background:#fff;transition:transform .18s}',
          '.dsh-tr-switch.on .dsh-tr-knob{transform:translateX(18px)}',
          '.dsh-tr-glist{display:flex;flex-direction:column;gap:6px;max-height:200px;overflow:auto;border:1px solid var(--dsw-alias-border-l2,#333);border-radius:8px;padding:6px;background:var(--dsw-alias-bg-layer-2,rgba(255,255,255,.02))}',
          '.dsh-tr-gitem{display:flex;align-items:center;gap:8px;padding:5px 7px;border-radius:6px;font-size:12px;background:var(--dsw-alias-bg-layer-1,rgba(255,255,255,.04))}',
          '.dsh-tr-gitem span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
          '.dsh-tr-gterm{flex:1;min-width:0;font-weight:600}',
          '.dsh-tr-gab{flex:1;min-width:0;color:var(--dsw-alias-label-secondary,#aaa)}',
          '.dsh-tr-gempty{padding:14px;text-align:center;font-size:12px;color:var(--dsw-alias-label-tertiary,#777)}',
          '.dsh-tr-gadd{display:grid;grid-template-columns:1.2fr 1fr 1fr auto;gap:6px;align-items:center}',
          '.dsh-tr-btn{padding:7px 14px;border-radius:8px;border:1px solid var(--dsw-alias-border-l3,#3a3a3a);background:var(--dsw-alias-bg-layer-2,rgba(255,255,255,.05));color:inherit;font-size:12.5px;cursor:pointer;font-family:inherit;white-space:nowrap}',
          '.dsh-tr-btn:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(255,255,255,.09))}',
          '.dsh-tr-btn.primary{border-color:transparent;background:var(--dsw-alias-button-primary-fill,#4d6bfe);color:#fff;font-weight:600}',
          '.dsh-tr-btn.primary:hover{filter:brightness(1.08)}',
          '.dsh-tr-btn.danger{color:var(--dsw-alias-state-error-primary,#ff5d5d)}',
          '.dsh-tr-mfoot{display:flex;justify-content:flex-end;gap:10px;padding:14px 20px;border-top:1px solid var(--dsw-alias-border-l2,#333);flex:none}',
          '.dsh-tr-hint{font-size:11.5px;line-height:1.5;color:var(--dsw-alias-label-tertiary,#888)}',
          '.dsh-tr-badge{display:inline-block;padding:1px 7px;border-radius:999px;font-size:10.5px;background:var(--dsw-alias-bg-layer-3,rgba(255,255,255,.1));color:var(--dsw-alias-label-secondary,#aaa)}'
        ].join('\n');
        document.head.appendChild(el);
      }

      // ── icons ────────────────────────────────────────────────────────
      function svg(props, children) {
        return h('svg', Object.assign({
          width: props.size || 18,
          height: props.size || 18,
          viewBox: '0 0 24 24',
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: 1.9,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
          'aria-hidden': 'true'
        }, props.extra || {}), children);
      }

      function IconTranslate(props) {
        return svg(props || {}, [
          h('path', { key: 'a', d: 'M5 8l6 6' }),
          h('path', { key: 'b', d: 'M4 14l6-6 2-3' }),
          h('path', { key: 'c', d: 'M2 5h12' }),
          h('path', { key: 'd', d: 'M7 2v3' }),
          h('path', { key: 'e', d: 'M22 22l-5-10-5 10' }),
          h('path', { key: 'f', d: 'M14 18h6' })
        ]);
      }

      function IconGear(props) {
        return svg(props || {}, [
          h('circle', { key: 'c', cx: 12, cy: 12, r: 3 }),
          h('path', {
            key: 'p',
            d: 'M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1.08-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1.08 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z'
          })
        ]);
      }

      function IconSwap(props) {
        return svg(props || {}, [
          h('path', { key: 'a', d: 'M7 16V4m0 0L3 8m4-4l4 4' }),
          h('path', { key: 'b', d: 'M17 8v12m0 0l4-4m-4 4l-4-4' })
        ]);
      }

      function IconCopy(props) {
        return svg(props || {}, [
          h('rect', { key: 'a', x: 9, y: 9, width: 13, height: 13, rx: 2 }),
          h('path', { key: 'b', d: 'M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1' })
        ]);
      }

      function IconClear(props) {
        return svg(props || {}, [
          h('path', { key: 'a', d: 'M18 6L6 18' }),
          h('path', { key: 'b', d: 'M6 6l12 12' })
        ]);
      }

      function IconClose(props) {
        return svg(props || {}, [
          h('path', { key: 'a', d: 'M18 6L6 18' }),
          h('path', { key: 'b', d: 'M6 6l12 12' })
        ]);
      }

      function IconTrash(props) {
        return svg(props || {}, [
          h('path', { key: 'a', d: 'M3 6h18' }),
          h('path', { key: 'b', d: 'M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2' }),
          h('path', { key: 'c', d: 'M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6' })
        ]);
      }

      // ── settings modal ───────────────────────────────────────────────
      function SettingsModal(props) {
        var draftState = useState(Object.assign({}, props.config));
        var draft = draftState[0];
        var setDraft = draftState[1];
        var addState = useState({ term: '', a: '', b: '', note: '' });
        var adding = addState[0];
        var setAdding = addState[1];
        var fileRef = React.useRef(null);
        var modelState = useState(null);
        var modelInfo = modelState[0];
        var setModelInfo = modelState[1];

        useEffect(function () {
          setDraft(Object.assign({}, props.config));
        }, [props.open]);

        // 只读展示 DSH 当前默认模型：模型不在插件里配置。
        useEffect(function () {
          if (!props.open) return undefined;
          var alive = true;
          callApi({ action: 'model' }).then(function (data) {
            if (alive) setModelInfo(data && !data.error ? data : null);
          }).catch(function () { /* 取不到只显示通用提示 */ });
          return function () { alive = false; };
        }, [props.open]);

        if (!props.open) return null;

        /**
         * 改语种时保持 A ≠ B：选了对方当前的语种就自动互换，
         * 而不是留一个「英→英」的空转配置。
         */
        function setLanguage(which, code) {
          var next = Object.assign({}, draft);
          if (which === 'a') {
            next.languageA = code;
            if (next.languageB === code) next.languageB = draft.languageA;
          } else {
            next.languageB = code;
            if (next.languageA === code) next.languageA = draft.languageB;
          }
          setDraft(next);
        }

        function patch(key, value) {
          var next = Object.assign({}, draft);
          next[key] = value;
          setDraft(next);
        }

        function addTerm() {
          if (!adding.term.trim() && !adding.a.trim() && !adding.b.trim()) return;
          var list = (draft.glossary || []).concat([{
            term: adding.term.trim(),
            a: adding.a.trim(),
            b: adding.b.trim(),
            note: adding.note.trim()
          }]);
          var next = Object.assign({}, draft, { glossary: list });
          setDraft(next);
          setAdding({ term: '', a: '', b: '', note: '' });
        }

        function removeTerm(index) {
          var list = (draft.glossary || []).slice();
          list.splice(index, 1);
          setDraft(Object.assign({}, draft, { glossary: list }));
        }

        function exportGlossary() {
          var blob = new Blob([JSON.stringify(draft.glossary || [], null, 2)], { type: 'application/json' });
          var url = root.URL.createObjectURL(blob);
          var a = document.createElement('a');
          a.href = url;
          a.download = 'translation-glossary.json';
          a.click();
          root.setTimeout(function () { root.URL.revokeObjectURL(url); }, 1000);
        }

        function importGlossary() {
          if (fileRef.current) fileRef.current.click();
        }

        function onFile(ev) {
          var file = ev.target.files && ev.target.files[0];
          ev.target.value = '';
          if (!file) return;
          var reader = new FileReader();
          reader.onload = function () {
            try {
              var parsed = JSON.parse(String(reader.result || '[]'));
              if (!Array.isArray(parsed)) throw new Error('需要 JSON 数组');
              var cleaned = parsed.map(function (item) {
                return {
                  term: String((item && item.term) || '').trim(),
                  a: String((item && (item.a || item.translationA)) || '').trim(),
                  b: String((item && (item.b || item.translationB)) || '').trim(),
                  note: String((item && item.note) || '').trim()
                };
              }).filter(function (item) { return item.term || item.a || item.b; });
              setDraft(Object.assign({}, draft, { glossary: (draft.glossary || []).concat(cleaned) }));
            } catch (err) {
              root.alert('导入失败：' + err.message);
            }
          };
          reader.readAsText(file);
        }

        function save() {
          props.onSave(normalizeConfig(draft));
        }

        var glossary = draft.glossary || [];

        return h('div', { className: 'dsh-tr-overlay', onMouseDown: function (e) { if (e.target === e.currentTarget) props.onClose(); } },
          h('div', { className: 'dsh-tr-modal', role: 'dialog', 'aria-label': '翻译设置' },
            h('div', { className: 'dsh-tr-mhead' },
              h('div', { className: 'dsh-tr-mtitle' }, '设置'),
              h('button', { className: 'dsh-tr-iconbtn', onClick: props.onClose, title: '关闭' }, h(IconClose, { size: 16 }))
            ),
            h('div', { className: 'dsh-tr-mbody' },
              // language section
              h('div', { className: 'dsh-tr-sec' },
                h('div', { className: 'dsh-tr-sec-title' }, '翻译语种'),
                h('div', { className: 'dsh-tr-grid2' },
                  h('div', { className: 'dsh-tr-field' },
                    h('label', { className: 'dsh-tr-label' }, '语种 A'),
                    h('select', {
                      className: 'dsh-tr-select',
                      value: draft.languageA || 'zh',
                      onChange: function (e) { setLanguage('a', e.target.value); }
                    }, LANGUAGES.map(function (lang) {
                      return h('option', {
                        key: lang.code,
                        value: lang.code,
                        disabled: lang.code === draft.languageB
                      }, lang.name);
                    }))
                  ),
                  h('div', { className: 'dsh-tr-field' },
                    h('label', { className: 'dsh-tr-label' }, '语种 B'),
                    h('select', {
                      className: 'dsh-tr-select',
                      value: draft.languageB || 'en',
                      onChange: function (e) { setLanguage('b', e.target.value); }
                    }, LANGUAGES.map(function (lang) {
                      return h('option', {
                        key: lang.code,
                        value: lang.code,
                        disabled: lang.code === draft.languageA
                      }, lang.name);
                    }))
                  )
                ),
                h('div', { className: 'dsh-tr-hint' }, '双向翻译：文本以语种 A 为主时译为语种 B，其余（混合文本按主要语种判断）译为语种 A。A 与 B 不能相同。'),
                h('div', { className: 'dsh-tr-hint' }, modelInfo
                  ? '翻译模型：' + modelInfo.provider + ' / ' + modelInfo.model + '（跟随 DSH 默认模型，无需在这里配置）'
                  : '翻译模型：跟随 DSH 当前默认模型，无需在这里配置。')
              ),
              // glossary section
              h('div', { className: 'dsh-tr-sec' },
                h('div', { className: 'dsh-tr-sec-title' }, '专业名词'),
                glossary.length
                  ? h('div', { className: 'dsh-tr-glist' }, glossary.map(function (item, index) {
                    return h('div', { className: 'dsh-tr-gitem', key: index },
                      h('span', { className: 'dsh-tr-gterm', title: item.term }, item.term || '—'),
                      h('span', { className: 'dsh-tr-gab', title: (LANG_NAMES[draft.languageA] || 'A') + ': ' + (item.a || '—') }, (item.a || '—')),
                      h('span', { className: 'dsh-tr-gab', title: (LANG_NAMES[draft.languageB] || 'B') + ': ' + (item.b || '—') }, (item.b || '—')),
                      h('button', { className: 'dsh-tr-mini', title: '删除', onClick: function () { removeTerm(index); } }, h(IconTrash, { size: 13 }))
                    );
                  }))
                  : h('div', { className: 'dsh-tr-gempty' }, '暂无专业名词'),
                h('div', { className: 'dsh-tr-gadd' },
                  h('input', {
                    className: 'dsh-tr-input',
                    placeholder: '术语',
                    value: adding.term,
                    onChange: function (e) { setAdding(Object.assign({}, adding, { term: e.target.value })); }
                  }),
                  h('input', {
                    className: 'dsh-tr-input',
                    placeholder: (LANG_NAMES[draft.languageA] || 'A') + ' 译文',
                    value: adding.a,
                    onChange: function (e) { setAdding(Object.assign({}, adding, { a: e.target.value })); }
                  }),
                  h('input', {
                    className: 'dsh-tr-input',
                    placeholder: (LANG_NAMES[draft.languageB] || 'B') + ' 译文',
                    value: adding.b,
                    onChange: function (e) { setAdding(Object.assign({}, adding, { b: e.target.value })); }
                  }),
                  h('button', { className: 'dsh-tr-btn', onClick: addTerm }, '添加')
                ),
                h('div', { className: 'dsh-tr-row' },
                  h('div', { className: 'dsh-tr-hint' }, '支持导入/导出 JSON 术语表'),
                  h('div', { style: { display: 'flex', gap: 8 } },
                    h('button', { className: 'dsh-tr-btn', onClick: importGlossary }, '导入'),
                    h('button', { className: 'dsh-tr-btn', onClick: exportGlossary }, '导出')
                  )
                ),
                h('input', { ref: fileRef, type: 'file', accept: '.json,application/json', style: { display: 'none' }, onChange: onFile })
              )
            ),
            h('div', { className: 'dsh-tr-mfoot' },
              h('button', { className: 'dsh-tr-btn', onClick: props.onClose }, '取消'),
              h('button', { className: 'dsh-tr-btn primary', onClick: save }, '保存')
            )
          )
        );
      }

      // ── translation page ─────────────────────────────────────────────
      function TranslationPage() {
        var configState = useState(readConfig());
        var config = configState[0];
        var setConfig = configState[1];
        var sourceState = useState('');
        var source = sourceState[0];
        var setSource = sourceState[1];
        var outputState = useState('');
        var output = outputState[0];
        var setOutput = outputState[1];
        var busyState = useState(false);
        var busy = busyState[0];
        var setBusy = busyState[1];
        var errorState = useState('');
        var error = errorState[0];
        var setError = errorState[1];
        var openState = useState(false);
        var settingsOpen = openState[0];
        var setSettingsOpen = openState[1];
        var copiedState = useState(false);
        var copied = copiedState[0];
        var setCopied = copiedState[1];

        var langA = LANG_NAMES[config.languageA] || config.languageA;
        var langB = LANG_NAMES[config.languageB] || config.languageB;

        // 迁移：首次挂载时用规范化后的配置覆盖 localStorage，
        // 把旧版本遗留的 provider/model/baseUrl/apiKey 字段清出去。
        useEffect(function () {
          writeConfig(normalizeConfig(config));
        }, []);

        var run = useCallback(function () {
          var text = source;
          if (!text.trim() || busy) return;
          setBusy(true);
          setError('');
          setOutput('');
          callApi({ action: 'translate', text: text, config: config })
            .then(function (data) {
              setOutput(data.translation || '');
            })
            .catch(function (err) {
              setError(err && err.message ? err.message : String(err));
            })
            .then(function () { setBusy(false); });
        }, [source, busy, config]);

        function onKeyDown(e) {
          if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
            e.preventDefault();
            run();
          }
        }

        function swap() {
          var next = Object.assign({}, config, {
            languageA: config.languageB,
            languageB: config.languageA
          });
          setConfig(next);
          writeConfig(next);
          setOutput('');
          setError('');
        }

        function copyOutput() {
          if (!output) return;
          try {
            root.navigator.clipboard.writeText(output).then(function () {
              setCopied(true);
              root.setTimeout(function () { setCopied(false); }, 1200);
            });
          } catch (e) { /* clipboard unavailable */ }
        }

        function clearAll() {
          setSource('');
          setOutput('');
          setError('');
        }

        function saveSettings(next) {
          var normalized = normalizeConfig(next);
          setConfig(normalized);
          writeConfig(normalized);
          setSettingsOpen(false);
        }

        return h('div', { className: 'dsh-tr-page' },
          h('div', { className: 'dsh-tr-head' },
            h('div', { className: 'dsh-tr-title' }, '翻译'),
            h('button', {
              className: 'dsh-tr-iconbtn',
              title: '设置',
              'aria-label': '设置',
              onClick: function () { setSettingsOpen(true); }
            }, h(IconGear, { size: 17 }))
          ),
          h('div', { className: 'dsh-tr-body' },
            h('div', { className: 'dsh-tr-langbar' },
              h('span', { className: 'dsh-tr-lang' }, langA),
              h('button', { className: 'dsh-tr-swap', title: '交换语种', onClick: swap }, h(IconSwap, { size: 15 })),
              h('span', { className: 'dsh-tr-lang' }, langB)
            ),
            h('div', { className: 'dsh-tr-panels' },
              h('div', { className: 'dsh-tr-panel' },
                h('div', { className: 'dsh-tr-phead' },
                  h('span', null, '原文'),
                  source ? h('button', { className: 'dsh-tr-mini', title: '清空', onClick: clearAll }, h(IconClear, { size: 13 })) : null
                ),
                h('textarea', {
                  className: 'dsh-tr-textarea',
                  value: source,
                  placeholder: '输入要翻译的' + langA + '文本…\nCtrl+Enter 翻译',
                  spellCheck: false,
                  onChange: function (e) { setSource(e.target.value); },
                  onKeyDown: onKeyDown
                })
              ),
              h('div', { className: 'dsh-tr-panel' },
                h('div', { className: 'dsh-tr-phead' },
                  h('span', null, '译文'),
                  output ? h('button', {
                    className: 'dsh-tr-mini',
                    title: copied ? '已复制' : '复制',
                    onClick: copyOutput
                  }, copied ? h('span', { className: 'dsh-tr-badge' }, '已复制') : h(IconCopy, { size: 13 })) : null
                ),
                h('div', {
                  className: 'dsh-tr-out' + (error ? ' is-error' : (output || busy ? '' : ' is-muted'))
                },
                  busy ? '翻译中…' : (error ? error : (output || '译文将显示在这里'))
                )
              )
            ),
            h('button', {
              className: 'dsh-tr-run',
              disabled: !source.trim() || busy,
              onClick: run
            }, busy ? '翻译中…' : '翻译')
          ),
          h(SettingsModal, {
            open: settingsOpen,
            config: config,
            onClose: function () { setSettingsOpen(false); },
            onSave: saveSettings
          })
        );
      }

      // ── registration ─────────────────────────────────────────────────
      var inject = ['slots'];

      function apply(ctx) {
        injectStyles();
        ctx.slots.inject('sidebar.panellist', function () {
          return ctx.slots.register({
            name: 'sidebar.panellist',
            id: PANEL_ID,
            order: 30,
            label: function () { return '翻译'; }
          }, function () {
            return h(IconTranslate, { size: 18 });
          });
        });
        ctx.slots.inject('main', function () {
          return ctx.slots.register({
            name: 'main',
            key: PANEL_ID
          }, function () {
            return h(TranslationPage);
          });
        });
      }

      exports.name = 'dsh-translation-plugin';
      exports.inject = inject;
      exports.apply = apply;
      return module.exports;
    }
  });
})(typeof window !== 'undefined' ? window : typeof self !== 'undefined' ? self : null);
