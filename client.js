window.__ModuleLoader__.load({
  id: 'dsh-grill-deck',
  factory(require) {
    const React = require('react');
    const { useState, useEffect, useReducer, useRef, useCallback } = React;
    const h = React.createElement;

    /** 菜单行图标：自绘 SVG（火苗 + 对话气泡 + 选项圆点），与插件 icon.svg 同款 */
    function GrillDeckIcon() {
      return h('svg', {
        viewBox: '0 0 64 64',
        width: 16,
        height: 16,
        'aria-hidden': 'true',
        style: { display: 'block', flex: 'none' }
      },
        h('path', { d: 'M32 6c-9 9-13 15-13 24a13 13 0 0 0 26 0c0-9-4-15-13-24z', fill: '#ff7a3c' }),
        h('path', { d: 'M32 34a7 7 0 0 1-7-7c0-3.5 2.4-6.8 7-11 4.6 4.2 7 7.5 7 11a7 7 0 0 1-7 7z', fill: '#ffd166' }),
        h('path', { d: 'M16 42h32a5 5 0 0 1 5 5v4a5 5 0 0 1-5 5H27l-7 8v-8h-4a5 5 0 0 1-5-5v-4a5 5 0 0 1 5-5z', fill: '#2d5f8a' }),
        h('circle', { cx: 26, cy: 49, r: 2, fill: '#ffffff' }),
        h('circle', { cx: 32, cy: 49, r: 2, fill: '#ffffff' }),
        h('circle', { cx: 38, cy: 49, r: 2, fill: '#ffffff' })
      );
    }

    const STYLE_ID = 'dsh-grill-deck/style';
    const CSS = [
      // 触发器：对齐模型选择控件（28px、13px/400、无背景、hover 浅底、圆角 sm）
      '.grilla_root{position:relative;display:inline-flex;flex:none}',
      '.grilla_trigger{min-width:0;max-width:min(320px,45cqw);height:28px;color:var(--dsw-alias-label-secondary);cursor:pointer;background:0 0;border:none;outline:none;align-items:center;gap:4px;padding:0 4px 0 8px;font-size:13px;font-weight:400;line-height:20px;border-radius:var(--dsw-radius-sm);display:flex}',
      '.grilla_trigger:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover)}',
      '.grilla_trigger:disabled{color:var(--dsw-alias-label-dimmed);cursor:default}',
      '.grilla_triggerLabel{text-overflow:ellipsis;white-space:nowrap;min-width:0;overflow:hidden}',
      '.grilla_triggerMode{text-overflow:ellipsis;white-space:nowrap;min-width:0;color:var(--dsw-alias-label-caption);flex-shrink:1000;overflow:hidden}',
      '.grilla_chevron{color:var(--dsw-alias-label-caption);flex:none;transition:transform .12s;font-size:10px}',
      '.grilla_chevronOpen{transform:rotate(180deg)}',
      '.grilla_spinner{width:10px;height:10px;border:1.5px solid var(--dsw-alias-label-caption);border-top-color:transparent;border-radius:999px;flex:none;animation:grillaSpin .8s linear infinite}',
      '@keyframes grillaSpin{to{transform:rotate(360deg)}}',
      // 菜单：对齐模型选择的下拉（向上弹出、右对齐；底色=纯白不透光，悬停为灰）
      '.grilla_menu{--dsw-elevation-stroke-color:var(--dsw-alias-border-l1);position:absolute;right:0;bottom:calc(100% + 8px);width:max-content;min-width:min(240px,100vw - 32px);max-width:min(360px,100vw - 32px);max-height:min(360px,100vh - 96px);background:var(--dsw-alias-bg-base);border:0;border-radius:var(--dsw-radius-lg);box-shadow:var(--dsw-elevation-prominent);color:var(--dsw-alias-label-primary);padding:4px;display:flex;flex-direction:column;overflow:hidden;z-index:1100}',
      '.grilla_item{display:flex;align-items:center;gap:6px;padding:6px 8px;border:none;background:none;border-radius:var(--dsw-radius-md);color:var(--dsw-alias-label-primary);font-family:inherit;font-size:13px;line-height:20px;text-align:left;cursor:pointer}',
      '.grilla_item:hover{background:var(--dsw-alias-interactive-bg-hover)}',
      '.grilla_itemText{flex:1;min-width:0}',
      '.grilla_itemCheck{color:var(--dsw-alias-label-primary);flex:none;font-size:12px}',
      // 官方问题卡 detail 仅 2px 边距（正文贴边）：改为内嵌浅灰面板，与标题/选项区分
      // 背景 = 悬停灰与卡片底色 50% 混合，取中间灰度
      '.wnLwla_detail.wnLwla_detail{margin:0 16px 10px;padding:10px 14px;background:color-mix(in srgb, var(--dsw-alias-interactive-bg-hover) 50%, var(--dsw-alias-bg-base));border:.5px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-md)}',
      '.grillqa_row{display:flex;align-items:center;min-width:0;font-size:12px}',
      '.grillqa_rowTitle{color:var(--dsw-alias-label-primary)}',
      '.grillqa_rowSep{margin:0 6px;opacity:.6;color:var(--dsw-alias-label-secondary)}',
      '.grillqa_rowStatus{color:var(--dsw-alias-label-secondary)}',
      '.grillqa_rowError{color:var(--dsw-alias-state-error-primary)}',
      '.grillqa_rowOk{color:var(--dsw-alias-state-success-primary)}',
      '.grillqa_panelBtn{height:22px;border:none;border-radius:999px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font-family:inherit;font-size:12px;cursor:pointer;padding:0 10px;margin-left:8px;display:inline-flex;align-items:center;white-space:nowrap}',
      '.grillqa_panelBtn:hover{background:var(--dsw-alias-bg-layer-1)}',
      '.grillqa_qaList{margin-top:6px;display:flex;flex-direction:column;gap:6px;width:100%}',
      '.grillqa_qaItem{border:.5px solid var(--dsw-alias-border-l1);border-radius:8px;padding:6px 10px;background:var(--dsw-alias-bg-layer-1)}',
      '.grillqa_qaQ{color:var(--dsw-alias-label-primary);font-size:12px}',
      '.grillqa_qaA{color:var(--dsw-alias-label-secondary);font-size:12px;margin-top:2px}',
      // 设置页「Grill 问答卡」：一张卡片 + 三个单选 + 保存（沿用 DSH 设置页的卡片观感）
      '.grillcfg_root{display:flex;flex-direction:column;gap:12px;width:100%;max-width:760px}',
      '.grillcfg_card{border:.5px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-lg);background:var(--dsw-alias-bg-base);padding:14px 16px;display:flex;flex-direction:column;gap:12px}',
      '.grillcfg_head{display:flex;align-items:center;gap:6px}',
      '.grillcfg_title{font-size:14px;font-weight:600;line-height:22px;color:var(--dsw-alias-label-primary)}',
      '.grillcfg_hint{font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary)}',
      '.grillcfg_options{display:flex;flex-direction:column;gap:8px}',
      '.grillcfg_option{display:flex;align-items:center;gap:8px;font-size:13px;line-height:20px;color:var(--dsw-alias-label-primary);cursor:pointer}',
      '.grillcfg_option input{accent-color:var(--dsw-alias-button-primary-fill);margin:0;width:14px;height:14px;cursor:pointer;flex:none}',
      '.grillcfg_optionSub{color:var(--dsw-alias-label-caption);font-size:12px}',
      '.grillcfg_footer{display:flex;align-items:center;gap:10px}',
      '.grillcfg_save{height:28px;padding:0 14px;border:none;border-radius:14px;background:var(--dsw-alias-button-primary-fill);color:var(--dsw-alias-label-primary-foreground);font-family:inherit;font-size:12px;line-height:18px;cursor:pointer;flex:none}',
      '.grillcfg_save:hover:not(:disabled){background:var(--dsw-alias-button-primary-hover)}',
      '.grillcfg_save:disabled{opacity:.4;cursor:not-allowed}',
      '.grillcfg_status{font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary)}',
      '.grillcfg_statusErr{color:var(--dsw-alias-state-error-primary)}',
      '.grillcfg_where{font-size:12px;line-height:18px;color:var(--dsw-alias-label-caption)}'
    ].join('\n');

    const MODES = [
      { id: 'off', menuZh: '关', shortZh: '关', menuEn: 'Off', shortEn: 'Off' },
      { id: 'grill-me', menuZh: 'dsh-grill-deck 追问', shortZh: '追问', menuEn: 'dsh-grill-deck Interview', shortEn: 'Interview' },
      { id: 'grill-with-docs', menuZh: 'dsh-grill-deck 追问并生成文档', shortZh: '追问并生成文档', menuEn: 'dsh-grill-deck Interview + Docs', shortEn: 'Interview + Docs' }
    ];

    function isZh() {
      return typeof document !== 'undefined'
        && String((document.documentElement && document.documentElement.lang) || '').toLowerCase().startsWith('zh');
    }

    /**
     * 界面语言（auto 的回退）。locale 运行时会把生效语言同步到 <html lang>，但 React 不会
     * 因为这个属性变了自己重绘，所以这里盯住它，变化时通知订阅者 —— 用户在
     * 「设置 → 通用设置 → 语言」里切换后，插件文案才会跟着变。
     */
    const interfaceLanguage = (() => {
      let value = isZh();
      const listeners = new Set();
      const sync = () => {
        const next = isZh();
        if (next === value) return;
        value = next;
        for (const listener of [...listeners]) listener();
      };
      if (typeof MutationObserver === 'function' && typeof document !== 'undefined' && document.documentElement) {
        new MutationObserver(sync).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
      }
      return {
        get: () => value,
        subscribe(listener) {
          listeners.add(listener);
          return () => { listeners.delete(listener); };
        }
      };
    })();

    /** 选项语言：用户偏好 zh/en 强制覆盖，auto（默认）跟随界面语言 */
    function resolveOptionsLanguage(preference) {
      if (preference === 'zh' || preference === 'en') return preference;
      return interfaceLanguage.get() ? 'zh' : 'en';
    }

    /**
     * 选项语言偏好：host 侧一条路由读写（host 半边 index.js 的 PREFERENCE_ROUTE）。
     * 输入框下拉与设置页在同一个 bundle 里，所以用模块级 store 做同步：设置页保存后
     * 下拉立刻跟着变，不需要刷新页面。
     */
    const optionsLanguage = (() => {
      let value = 'auto';
      const listeners = new Set();
      return {
        get: () => value,
        set(next) {
          if (next !== 'auto' && next !== 'zh' && next !== 'en') return;
          if (next === value) return;
          value = next;
          for (const listener of [...listeners]) listener();
        },
        subscribe(listener) {
          listeners.add(listener);
          return () => { listeners.delete(listener); };
        }
      };
    })();

    /** 订阅偏好：两个消费者共用，保存后同时重渲染 */
    function useOptionsLanguage() {
      const [value, setValue] = useState(optionsLanguage.get());
      useEffect(() => optionsLanguage.subscribe(() => { setValue(optionsLanguage.get()); }), []);
      return value;
    }

    /** 插件自己这一侧的 UI 语言：选项语言设置优先，auto 跟随界面语言（两者都可变） */
    function useGrillLang() {
      const [, rerender] = useReducer((n) => n + 1, 0);
      useEffect(() => {
        const offPreference = optionsLanguage.subscribe(rerender);
        const offInterface = interfaceLanguage.subscribe(rerender);
        return () => {
          offPreference();
          offInterface();
        };
      }, []);
      return resolveOptionsLanguage(optionsLanguage.get());
    }

    /** 读一次 host 侧的有效值（用户偏好 > 部署默认值）；路由缺席时保持 auto */
    function loadOptionsLanguage() {
      if (typeof fetch !== 'function') return;
      fetch('/dsh-grill-deck/preferences', { headers: { accept: 'application/json' } })
        .then((response) => (response.ok ? response.json() : null))
        .then((body) => {
          if (body !== null && typeof body === 'object') optionsLanguage.set(body.optionsLanguage);
        })
        .catch(() => {});
    }

    /** 写偏好；host 回什么就是什么（它是唯一权威） */
    async function saveOptionsLanguage(next) {
      const response = await fetch('/dsh-grill-deck/preferences', {
        method: 'PUT',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({ optionsLanguage: next })
      });
      if (!response.ok) throw new Error(`preferences rejected with HTTP ${response.status}`);
      const body = await response.json();
      optionsLanguage.set(body.optionsLanguage);
      return body.optionsLanguage;
    }

    function modeText(mode, menu, lang) {
      const entry = MODES.find((item) => item.id === mode) || MODES[0];
      return lang === 'zh' ? (menu ? entry.menuZh : entry.shortZh) : (menu ? entry.menuEn : entry.shortEn);
    }

    /** 输入框内部右侧的模式选择（状态来自会话投影，零查询、零命令行） */
    function GrillModeSelect(props) {
      const sessionId = props.sessionId ?? props.grillSessionId;
      const runCommand = props.runCommand;
      const useProjection = props.useProjection;
      const [open, setOpen] = useState(false);
      const [busy, setBusy] = useState(false);
      const wrapRef = useRef(null);

      // 会话投影：armed 模式随命令事件自动更新；undefined = 尚未同步 → 显示 …
      const mode = typeof useProjection === 'function'
        ? useProjection('grillMode', (view) => (view === undefined ? null : view.mode ?? 'none'))
        : null;
      // 选项语言来自设置页（部署默认值 + 用户偏好），与模式状态无关
      const lang = useGrillLang();

      const apply = useCallback(async (modeId) => {
        if (typeof runCommand !== 'function') return;
        setBusy(true);
        try {
          const line = modeId === 'off' ? '/dsh-grill-deck off' : `/dsh-grill-deck ${modeId}`;
          await runCommand(line, new AbortController().signal);
          // 状态展示由会话投影驱动，提交成功后投影自动更新
        } catch {
          // 提交失败：保持投影现状显示
        } finally {
          setBusy(false);
        }
      }, [runCommand]);

      useEffect(() => {
        if (!open) return undefined;
        const onPointerDown = (event) => {
          if (wrapRef.current !== null && event.target instanceof Node && !wrapRef.current.contains(event.target)) {
            setOpen(false);
          }
        };
        const onKeyDown = (event) => {
          if (event.key === 'Escape') setOpen(false);
        };
        document.addEventListener('pointerdown', onPointerDown, true);
        document.addEventListener('keydown', onKeyDown, true);
        return () => {
          document.removeEventListener('pointerdown', onPointerDown, true);
          document.removeEventListener('keydown', onKeyDown, true);
        };
      }, [open]);

      const zh = lang === 'zh';
      const active = mode !== null && mode !== 'none';
      return h('div', { className: 'grilla_root', ref: wrapRef },
        h('button', {
          type: 'button',
          className: 'grilla_trigger',
          onClick: () => setOpen(!open),
          'aria-expanded': open ? 'true' : 'false',
          disabled: busy || sessionId === undefined,
          title: zh ? '切换 Grill 问答模式' : 'Switch Grill Q&A mode'
        },
          h('span', { className: 'grilla_triggerLabel' }, 'dsh-grill-deck'),
          h('span', { className: 'grilla_triggerMode' }, '· ' + (mode === null ? '…' : modeText(mode === 'none' ? 'off' : mode, false, lang))),
          busy
            ? h('span', { className: 'grilla_spinner', 'aria-hidden': 'true' })
            : h('span', {
              className: 'grilla_chevron' + (open ? ' grilla_chevronOpen' : ''),
              'aria-hidden': 'true'
            }, '▾')),
        open === true && h('div', { className: 'grilla_menu', role: 'menu' },
          MODES.map((item) => h('button', {
            key: item.id,
            type: 'button',
            role: 'menuitemradio',
            'aria-checked': (mode === 'none' ? 'off' : mode) === item.id ? 'true' : 'false',
            className: 'grilla_item',
            onClick: () => {
              setOpen(false);
              apply(item.id);
            }
          },
            h('span', { className: 'grilla_itemText' }, modeText(item.id, true, lang)),
            (mode === 'none' ? 'off' : mode) === item.id && h('span', { className: 'grilla_itemCheck', 'aria-hidden': 'true' }, '✓'))))
      );
    }

    /**
     * 设置 → Grill 问答卡：下拉选项的中英文。
     *
     * 这是 DSH 给第三方插件的正规入口（`settings.section` 插槽，与 dsh-pet 的
     * 「桌宠配置」同一条路），不走 settings 命名空间 —— 那个白名单只对官方包开放。
     */
    function GrillSettingsSection() {
      const saved = useOptionsLanguage();
      const zh = useGrillLang() === 'zh';
      const [draft, setDraft] = useState(saved);
      const [busy, setBusy] = useState(false);
      const [status, setStatus] = useState(null);

      useEffect(() => { setDraft(saved); }, [saved]);

      const save = useCallback(async () => {
        if (busy || draft === saved) return;
        setBusy(true);
        setStatus(null);
        try {
          await saveOptionsLanguage(draft);
          setStatus({ ok: true, text: zh ? '已保存' : 'Saved' });
        } catch {
          setStatus({
            ok: false,
            text: zh ? '保存失败：偏好文件没写进去' : 'Save failed: the preference file could not be written'
          });
        } finally {
          setBusy(false);
        }
      }, [busy, draft, saved, zh]);

      const choose = (value) => {
        setDraft(value);
        setStatus(null);
      };
      const options = [
        { id: 'auto', label: zh ? '跟随界面语言' : 'Follow the interface language' },
        { id: 'zh', label: '中文' },
        { id: 'en', label: 'English' }
      ];

      return h('div', { className: 'grillcfg_root' },
        h('div', { className: 'grillcfg_card' },
          h('div', { className: 'grillcfg_head' },
            h('span', { className: 'grillcfg_title' }, zh ? 'Grill 问答卡' : 'Grill Q&A card')),
          h('div', { className: 'grillcfg_hint' }, zh
            ? '选项语言：这个插件自己的界面用中文还是英文——包括这里的标题和说明、输入框右侧的下拉，以及工具调用行。'
            : 'Option language: whether this plugin’s own interface is Chinese or English — this page, the composer dropdown, and the tool-call row.'),
          h('div', { className: 'grillcfg_options' }, options.map((option) => h('label', {
            key: option.id,
            className: 'grillcfg_option'
          },
            h('input', {
              type: 'radio',
              name: 'grill-deck-options-language',
              value: option.id,
              checked: draft === option.id,
              disabled: busy,
              onChange: () => choose(option.id)
            }),
            h('span', null, option.label)))),
          h('div', { className: 'grillcfg_footer' },
            h('button', {
              type: 'button',
              className: 'grillcfg_save',
              disabled: busy || draft === saved,
              onClick: save
            }, busy ? (zh ? '保存中…' : 'Saving…') : (zh ? '保存' : 'Save')),
            status !== null && h('span', {
              className: 'grillcfg_status' + (status.ok ? '' : ' grillcfg_statusErr')
            }, status.text))),
        h('div', { className: 'grillcfg_where' }, zh
          ? '保存后立刻生效，不用刷新页面。选择存在 $DSH_HOME/dsh-grill-deck/config.json；没存过时用部署默认值（profile 的 cordis.patch.yml 里 dsh-grill-deck 的 config.optionsLanguage）。'
          : 'Takes effect immediately, no page refresh. The choice is stored in $DSH_HOME/dsh-grill-deck/config.json; until you save, the deployment default in cordis.patch.yml applies.')
      );
    }

    function isRecord(value) {
      return typeof value === 'object' && value !== null && !Array.isArray(value);
    }

    function questionsOf(raw) {
      let parsed;
      try {
        parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
      } catch {
        return null;
      }
      if (!isRecord(parsed) || !Array.isArray(parsed.questions) || parsed.questions.length === 0) return null;
      const questions = [];
      const ids = new Set();
      for (const question of parsed.questions) {
        if (!isRecord(question) || typeof question.id !== 'string' || typeof question.question !== 'string' || ids.has(question.id)) {
          return null;
        }
        ids.add(question.id);
        let options;
        if (Array.isArray(question.options)) {
          options = question.options
            .filter((option) => isRecord(option) && typeof option.label === 'string')
            .map((option) => ({
              label: option.label,
              ...(typeof option.description === 'string' ? { description: option.description } : {})
            }));
        }
        questions.push({
          id: question.id,
          question: question.question,
          ...(typeof question.header === 'string' ? { header: question.header } : {}),
          ...(options !== undefined && options.length > 0 ? { options } : {}),
          ...(question.multi_select === true ? { multiSelect: true } : {})
        });
      }
      return questions;
    }

    function answersOf(block) {
      if (!Array.isArray(block.content)) return null;
      const texts = block.content
        .filter((part) => isRecord(part) && part.type === 'text' && typeof part.text === 'string')
        .map((part) => part.text);
      if (texts.length === 0) return null;
      let parsed;
      try {
        parsed = JSON.parse(texts.join('\n'));
      } catch {
        return null;
      }
      if (!isRecord(parsed) || !Array.isArray(parsed.answers)) return null;
      const answers = [];
      for (const answer of parsed.answers) {
        if (!isRecord(answer) || typeof answer.id !== 'string'
          || !Array.isArray(answer.selected) || !answer.selected.every((item) => typeof item === 'string')
          || (answer.custom !== undefined && typeof answer.custom !== 'string')) {
          return null;
        }
        answers.push({
          id: answer.id,
          selected: [...answer.selected],
          ...(answer.custom !== undefined ? { custom: answer.custom } : {})
        });
      }
      return answers;
    }

    /** grill_round 工具调用行：状态、重开问题卡、问答摘要 */
    function GrillRoundRow(props) {
      const { block, callId, revealPanel } = props;
      const zh = useGrillLang() === 'zh';
      let state = 'running';
      let errorCode;
      let answers = null;
      if (isRecord(block) && 'kind' in block) {
        if (block.isError === true) {
          state = 'error';
          errorCode = block.error && isRecord(block.error) ? block.error.code : undefined;
        } else {
          state = 'settled';
          answers = answersOf(block);
        }
      }
      const questions = questionsOf(isRecord(block) ? block.argsRaw : undefined);
      const count = questions === null ? 0 : questions.length;

      if (state === 'running') {
        return h('div', { className: 'grillqa_row', 'data-tool': 'grill_round', 'data-state': 'running' },
          h('span', { className: 'grillqa_rowTitle' }, zh ? 'Grill 问答' : 'Grill Q&A'),
          h('span', { className: 'grillqa_rowSep' }, '·'),
          h('span', { className: 'grillqa_rowStatus' },
            zh ? `等待回答（${count === 0 ? '?' : count} 问）…` : `Waiting for answers (${count === 0 ? '?' : count} questions)…`),
          typeof revealPanel === 'function' && h('button', {
            type: 'button',
            className: 'grillqa_panelBtn',
            onClick: () => revealPanel(callId)
          }, zh ? '重新打开问题卡' : 'Reopen card'));
      }

      if (state === 'error') {
        const verdict = errorCode === 'ASK_CANCELLED'
          ? (zh ? '已取消' : 'Cancelled')
          : errorCode === 'ASK_ABORTED'
            ? (zh ? '已中断' : 'Interrupted')
            : (zh ? '出错' : 'Error');
        return h('div', { className: 'grillqa_row', 'data-tool': 'grill_round', 'data-state': 'error' },
          h('span', { className: 'grillqa_rowTitle' }, zh ? 'Grill 问答' : 'Grill Q&A'),
          h('span', { className: 'grillqa_rowSep' }, '·'),
          h('span', { className: 'grillqa_rowError' }, verdict));
      }

      const total = answers === null ? 0 : answers.length;
      const answered = answers === null ? 0
        : answers.filter((answer) => answer.selected.length > 0 || String(answer.custom ?? '') !== '').length;
      const lines = [];
      if (questions !== null && answers !== null) {
        const byId = new Map(answers.map((answer) => [answer.id, answer]));
        for (const question of questions) {
          const answer = byId.get(question.id);
          const chosen = answer !== undefined && answer.selected.length > 0
            ? answer.selected.join('、')
            : (zh ? '（跳过）' : '(skipped)');
          const note = answer !== undefined && answer.custom ? ` — ${answer.custom}` : '';
          lines.push({ q: question.question, a: chosen + note });
        }
      }
      return h('div', { className: 'grillqa_row', 'data-tool': 'grill_round', 'data-state': 'settled' },
        h('div', { style: { display: 'flex', flexDirection: 'column', minWidth: 0 } },
          h('div', { style: { display: 'flex', alignItems: 'center' } },
            h('span', { className: 'grillqa_rowTitle' }, zh ? 'Grill 问答' : 'Grill Q&A'),
            h('span', { className: 'grillqa_rowSep' }, '·'),
            h('span', { className: 'grillqa_rowOk' },
              zh ? `已答 ${answered}/${total} 问` : `${answered}/${total} answered`)),
          lines.length > 0 && h('div', { className: 'grillqa_qaList' },
            lines.map((line, index) => h('div', { key: index, className: 'grillqa_qaItem' },
              h('div', { className: 'grillqa_qaQ' }, line.q),
              h('div', { className: 'grillqa_qaA' }, line.a)))))
      );
    }

    return {
      inject: ['slots', 'remote', 'remote.commands', 'commandUi'],
      apply(ctx) {
        ctx.effect(() => {
          if (typeof document === 'undefined') return undefined;
          if (document.querySelector(`style[data-plugin-css=${JSON.stringify(STYLE_ID)}]`) !== null) return undefined;
          const tag = document.createElement('style');
          tag.dataset.plugin = 'dsh-grill-deck';
          tag.dataset.pluginCss = STYLE_ID;
          tag.textContent = CSS;
          document.head.appendChild(tag);
          return () => tag.remove();
        }, 'dsh-grill-deck: styles');

        // 指令菜单行图标：补丁 commandUi.candidates，给 /dsh-grill-deck 行注入自绘火苗图标
        // （与 dsh-pet 同款机制：菜单行对象支持 icon 字段，仅在行上无图标时注入）
        ctx.effect(() => {
          const commandUi = typeof ctx.get === 'function' ? ctx.get('commandUi') : undefined;
          const icon = GrillDeckIcon;
          if (commandUi === undefined || commandUi === null
            || typeof commandUi.candidates !== 'function' || typeof icon !== 'function') {
            return () => {};
          }
          const original = commandUi.candidates;
          const patched = async (session, req) => {
            const rows = await original.call(commandUi, session, req);
            if (!Array.isArray(rows)) return rows;
            try {
              return rows.map((raw) => {
                if (raw === null || typeof raw !== 'object'
                  || raw.name !== 'dsh-grill-deck' || raw.icon !== undefined) return raw;
                return { ...raw, icon };
              });
            } catch {
              return rows;
            }
          };
          commandUi.candidates = patched;
          return () => {
            if (commandUi.candidates === patched) commandUi.candidates = original;
          };
        }, 'dsh-grill-deck: command icon');

        // 模式下拉框：输入框内部右侧工具行（新会话无 sessionId 时也渲染，置灰待用）
        ctx.slots.inject('conversation.input.right', () => ctx.slots.register({
          name: 'conversation.input.right',
          id: 'dsh-grill-deck-mode',
          order: 5,
          label: 'Grill 问答模式',
          inject: (sessionId) => ({
            grillSessionId: sessionId,
            runCommand: (line, signal) => ctx.remote.commands.execute(sessionId, line, [], signal)
          })
        }, GrillModeSelect));

        // 选项语言：先读一次 host 侧有效值（设置页与下拉共用），再挂设置页
        loadOptionsLanguage();

        // 设置页「Grill 问答卡」：左侧导航多一项，里面只有选项语言这一个设置。
        // 用 settings.section 插槽（dsh-pet 的「桌宠配置」同一条路），不走 settings 命名空间。
        //
        // 导航项的 label 在注册时就定下来了，不会跟着我们的偏好重算；所以语言真的翻转时
        // 重新注册一次，让左侧菜单和页面里的文案始终是同一种语言。
        ctx.slots.inject('settings.section', () => {
          let dispose = null;
          let registeredLang = null;
          const register = () => {
            const lang = resolveOptionsLanguage(optionsLanguage.get());
            if (lang === registeredLang && dispose !== null) return;
            registeredLang = lang;
            if (dispose !== null) dispose();
            const stop = ctx.slots.register({
              name: 'settings.section',
              id: 'grill-deck',
              order: 31,
              label: lang === 'zh' ? 'Grill 问答卡' : 'Grill Q&A Card'
            }, GrillSettingsSection);
            dispose = typeof stop === 'function' ? stop : null;
          };
          register();
          const offPreference = optionsLanguage.subscribe(register);
          const offInterface = interfaceLanguage.subscribe(register);
          return () => {
            offPreference();
            offInterface();
            if (dispose !== null) dispose();
          };
        });

        // grill_round 工具调用行
        ctx.slots.inject('tool.call.toolview', () => ctx.slots.register({
          name: 'tool.call.toolview',
          key: 'grill_round',
          inject: (sessionId) => ({
            revealPanel: (callId) => ctx.get('userQuestionPanels')?.reveal(sessionId, callId) ?? false
          })
        }, GrillRoundRow));
      }
    };
  }
});
