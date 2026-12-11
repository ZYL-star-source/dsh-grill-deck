window.__ModuleLoader__.load({
  id: 'dsh-grill-deck',
  factory(require) {
    const React = require('react');
    const { useState, useEffect, useReducer, useRef, useCallback } = React;
    const h = React.createElement;

    /**
     * 问题详情弹窗要 portal 到 document.body：聊天滚动容器带 container-type（layout
     * containment 会给 fixed 后代建包含块）且 overflow 裁切，行内浮层跑不出去。
     * react-dom 在浏览器模块表里（官方客户端与 dsh-pet 都在直接 require），取不到时退回行内渲染。
     */
    let ReactDOM = null;
    try {
      ReactDOM = require('react-dom');
    } catch {
      ReactDOM = null;
    }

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
      // 已答气泡：右对齐、静态展开每题 Q/A（对标官方「已答问题」气泡，自绘以免依赖 ui-primitives）
      '.grillans_row{display:flex;flex-direction:column;align-items:flex-end;gap:4px;padding:4px 0}',
      '.grillans_bubble{max-width:72%;border-radius:var(--dsw-radius-xl);background:var(--dsw-specific-bubble);color:var(--dsw-alias-label-primary);font-size:var(--dsh-content-font-size,14px);line-height:calc(22px + var(--dsh-content-font-delta,0px));text-align:left;overflow-wrap:anywhere;padding:10px 16px}',
      '.grillans_label{display:block;color:var(--dsw-alias-label-secondary);font-size:var(--dsh-content-font-size-secondary,13px);line-height:calc(18px + var(--dsh-content-font-delta-secondary,0px))}',
      '.grillans_details{margin:8px 0 0;padding:8px 0 0;border-top:1px solid color-mix(in srgb,var(--dsw-alias-label-secondary) 24%,transparent)}',
      '.grillans_item+.grillans_item{margin-top:10px}',
      '.grillans_question{display:block;color:color-mix(in srgb,var(--dsw-alias-state-business-primary) 60%,var(--dsw-alias-label-secondary) 40%);font-size:12px}',
      '.grillans_item:hover .grillans_question,.grillans_item:focus-visible .grillans_question{color:color-mix(in srgb,var(--dsw-alias-state-business-primary) 85%,var(--dsw-alias-label-secondary) 15%)}',
      '.grillans_answer{margin:3px 0 0;color:var(--dsw-alias-label-primary);font-size:var(--dsh-content-font-size,14px)}',
      '.grillans_answerLabel{color:var(--dsw-alias-label-secondary);margin-right:4px}',
      '.grillans_actions{display:flex;align-items:center;gap:8px;margin-top:2px}',
      '.grillans_time{color:var(--dsw-alias-label-caption);font-size:11px}',
      '.grillans_action{border:0;background:0 0;color:var(--dsw-alias-label-secondary);font:inherit;font-size:11px;cursor:pointer;padding:0}',
      '.grillans_action:hover{color:var(--dsw-alias-label-primary)}',
      '.grillans_item{cursor:pointer;border-radius:6px}',
      '.grillans_item:focus-visible{outline:2px solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));outline-offset:2px}',
      // 问题详情弹窗：portal 到 body，逃出聊天滚动容器的 layout containment 与 overflow 裁切
      '.grillans_pop{position:fixed;z-index:1300;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);border:.5px solid var(--dsw-alias-border-l1);border-radius:12px;box-shadow:var(--dsw-elevation-prominent);padding:12px 14px;overflow:auto;font-size:13px;line-height:20px;text-align:left}',
      '.grillans_popTitle{font-weight:600;margin:0 0 6px}',
      '.grillans_popPara{margin:0 0 6px;white-space:pre-wrap}',
      '.grillans_popHead{margin:0 0 6px;font-weight:600}',
      '.grillans_popList{margin:0 0 6px;padding-left:18px}',
      '.grillans_popCode{background:var(--dsw-alias-bg-layer-1);border-radius:4px;padding:0 4px;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12px}',
      '.grillans_popLink{color:var(--dsw-alias-state-business-primary);text-decoration:underline}',
      '.grillans_popOptions{list-style:none;margin:8px 0 0;padding:8px 0 0;border-top:1px solid color-mix(in srgb,var(--dsw-alias-label-secondary) 24%,transparent)}',
      '.grillans_popOption{display:flex;align-items:flex-start;gap:8px;padding:4px 0}',
      '.grillans_popDot{width:12px;height:12px;border-radius:999px;border:1.5px solid var(--dsw-alias-label-secondary);flex:none;margin-top:4px;box-sizing:border-box}',
      '.grillans_popDotOn{border-color:var(--dsw-alias-state-business-primary);background:radial-gradient(circle,var(--dsw-alias-state-business-primary) 0 3px,transparent 3.2px)}',
      '.grillans_popOptionBody{display:flex;flex-direction:column;min-width:0}',
      '.grillans_popOptionLabel{color:var(--dsw-alias-label-secondary);font-size:13px;line-height:20px}',
      '.grillans_popOptionSelected .grillans_popOptionLabel{color:var(--dsw-alias-label-primary);font-weight:600}',
      '.grillans_popOptionDesc{color:var(--dsw-alias-label-caption);font-size:12px;line-height:18px}',
      '.grillans_popAnswer{margin-top:8px;padding:8px 10px;border-radius:8px;background:color-mix(in srgb,var(--dsw-alias-interactive-bg-hover) 50%,var(--dsw-alias-bg-base))}',
      '.grillans_popAnswerLabel{display:block;color:var(--dsw-alias-label-caption);font-size:11px;line-height:16px;margin-bottom:2px}',
      '.grillans_popClamp{max-height:120px;overflow:hidden}',
      '.grillans_popMore{border:0;background:0 0;color:var(--dsw-alias-state-business-primary);font:inherit;font-size:12px;cursor:pointer;padding:2px 0 0}',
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
          ...(typeof question.detail === 'string' ? { detail: question.detail } : {}),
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

    /** grill_round 工具调用行：状态、重开问题卡、查看已答内容 */
    function GrillRoundRow(props) {
      const { block, callId, revealPanel, reviewAnswers } = props;
      const zh = useGrillLang() === 'zh';
      // 「查看回答」打不开官方只读卡（没有 ui-user-questions 或面板能力缺失）时，退化为行内展开
      const [showList, setShowList] = useState(false);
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
          const text = answer === undefined ? '' : answerText(answer.selected, answer.custom, zh);
          lines.push({ q: question.question, a: text === '' ? (zh ? '（跳过）' : '(skipped)') : text });
        }
      }
      return h('div', { className: 'grillqa_row', 'data-tool': 'grill_round', 'data-state': 'settled' },
        h('div', { style: { display: 'flex', flexDirection: 'column', minWidth: 0 } },
          h('div', { style: { display: 'flex', alignItems: 'center' } },
            h('span', { className: 'grillqa_rowTitle' }, zh ? 'Grill 问答' : 'Grill Q&A'),
            h('span', { className: 'grillqa_rowSep' }, '·'),
            h('span', { className: 'grillqa_rowOk' },
              zh ? `已答 ${answered}/${total} 问` : `${answered}/${total} answered`),
            questions !== null && answers !== null && h('button', {
              type: 'button',
              className: 'grillqa_panelBtn',
              onClick: () => {
                // 优先打开官方的只读「已答卡」；拿不到面板能力就在行内展开问答列表
                if (typeof reviewAnswers === 'function') {
                  try {
                    if (reviewAnswers(callId, { questions, answers }) === true) return;
                  } catch {
                    // 面板能力异常：退回行内列表
                  }
                }
                setShowList(true);
              }
            }, zh ? '查看回答' : 'View answers')),
          showList && lines.length > 0 && h('div', { className: 'grillqa_qaList' },
            lines.map((line, index) => h('div', { key: index, className: 'grillqa_qaItem' },
              h('div', { className: 'grillqa_qaQ' }, line.q),
              h('div', { className: 'grillqa_qaA' }, line.a)))))
      );
    }

    const GRILL_ANSWER_KIND = 'grill-round-answer';

    /** JSON 对象或 null（工具参数/结果里的文本一律按 JSON 读） */
    function jsonValue(text) {
      let parsed;
      try {
        parsed = JSON.parse(text);
      } catch {
        return null;
      }
      return isRecord(parsed) ? parsed : null;
    }

    /** grill_round 参数 → 题面（id 唯一、id+question 必填；其余字段只留气泡需要的 header） */
    function callQuestionsOf(value) {
      if (!isRecord(value) || !Array.isArray(value.questions) || value.questions.length === 0) return null;
      const ids = new Set();
      const questions = [];
      for (const question of value.questions) {
        if (!isRecord(question) || typeof question.id !== 'string' || typeof question.question !== 'string'
          || ids.has(question.id)) return null;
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
          ...(typeof question.detail === 'string' ? { detail: question.detail } : {}),
          ...(typeof question.header === 'string' ? { header: question.header } : {}),
          ...(options !== undefined && options.length > 0 ? { options } : {}),
          ...(question.multi_select === true ? { multiSelect: true } : {})
        });
      }
      return questions;
    }

    /** 工具结果 → answers（题数与 id 必须一一对应；pending/错误/畸形结果不生成气泡） */
    function resultAnswersOf(questions, message) {
      if (!isRecord(message) || message.isError === true) return undefined;
      const content = message.content;
      if (!Array.isArray(content) || content.length !== 1) return undefined;
      const part = content[0];
      if (!isRecord(part) || part.type !== 'text' || typeof part.text !== 'string') return undefined;
      const value = jsonValue(part.text);
      if (value === null || value.pending === true || !Array.isArray(value.answers)
        || value.answers.length !== questions.length) return undefined;
      const ids = new Set(questions.map((question) => question.id));
      const answers = [];
      for (const answer of value.answers) {
        if (!isRecord(answer) || typeof answer.id !== 'string' || !ids.delete(answer.id)
          || !Array.isArray(answer.selected) || !answer.selected.every((item) => typeof item === 'string')
          || (answer.custom !== undefined && typeof answer.custom !== 'string')) return undefined;
        answers.push({
          id: answer.id,
          selected: [...answer.selected],
          ...(answer.custom !== undefined ? { custom: answer.custom } : {})
        });
      }
      return answers;
    }

    /** 推荐选项的约定后缀（工具描述要求模型把它写在标签结尾）——展示与复制时剥掉 */
    const RECOMMENDED_SUFFIX = /\s*[（(]\s*recommended\s*[）)]\s*$/iu;

    /** 去掉标签结尾的「(Recommended)」；剥成空串时保留原标签 */
    function stripRecommended(label) {
      const text = String(label);
      const stripped = text.replace(RECOMMENDED_SUFFIX, '');
      return stripped === '' ? text : stripped;
    }

    /** 一题答案的展示文本：所选（去后缀）用「、」连接，补充说明用「（补充：…）」标出；空串 = 跳过 */
    function answerText(selected, custom, zh) {
      const labels = (Array.isArray(selected) ? selected : [])
        .map(stripRecommended)
        .filter((label) => label !== '');
      const note = typeof custom === 'string' && custom.trim() !== ''
        ? `（${zh ? '补充' : 'note'}：${custom.trim()}）`
        : '';
      const base = labels.join(zh ? '、' : ', ');
      if (base !== '' && note !== '') return `${base} ${note}`;
      return base !== '' ? base : note;
    }

    /** 按问题 id 取展示文本（问题或答案缺失时为空串，由调用方显示「跳过」） */
    function answerTextOf(data, id, zh) {
      const answer = data.answers.find((item) => item.id === id);
      return answer === undefined ? '' : answerText(answer.selected, answer.custom, zh);
    }

    /** 复制文本：每题问题 + 「答：」答案（含补充说明；跳过明确写出），与气泡展开态一致 */
    function grillAnswerCopyText(data, zh) {
      return data.questions.map((question) => {
        const answer = answerTextOf(data, question.id, zh);
        return `${question.question}\n${zh ? '答：' : 'A: '}${answer === '' ? (zh ? '（跳过）' : '(skipped)') : answer}`;
      }).join('\n\n');
    }

    /** 写剪贴板；不可用或失败时返回 false（「已复制」提示只在成功时出现） */
    function copyToClipboard(text) {
      if (typeof navigator === 'undefined' || navigator.clipboard === undefined
        || typeof navigator.clipboard.writeText !== 'function') return Promise.resolve(false);
      return navigator.clipboard.writeText(text).then(() => true, () => false);
    }

    /** 气泡时间：HH:MM，读不到有效时间就返回空串 */
    function formatBubbleTime(time) {
      if (typeof time !== 'number' || !Number.isFinite(time)) return '';
      try {
        return new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit', hour12: false })
          .format(new Date(time));
      } catch {
        return '';
      }
    }

    /**
     * 行内 Markdown：**粗体**、*斜体*、`代码`、[文本](http(s) 链接)。
     * 全部渲染成 React 文本节点（不碰 innerHTML），外部内容按纯文本对待。
     */
    const INLINE_MARKDOWN = /(\*\*[^*\n]+\*\*|`[^`\n]+`|\*[^*\n]+\*|\[[^\]]+\]\([^)\s]+\))/gu;

    function renderInlineMarkdown(text, keyBase) {
      const nodes = [];
      let last = 0;
      let index = 0;
      let match;
      INLINE_MARKDOWN.lastIndex = 0;
      while ((match = INLINE_MARKDOWN.exec(text)) !== null) {
        if (match.index > last) nodes.push(text.slice(last, match.index));
        const token = match[0];
        const key = `${keyBase}:${index}`;
        if (token.startsWith('**')) {
          nodes.push(h('strong', { key }, token.slice(2, -2)));
        } else if (token.startsWith('`')) {
          nodes.push(h('code', { key, className: 'grillans_popCode' }, token.slice(1, -1)));
        } else if (token.startsWith('[')) {
          const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/u.exec(token);
          if (link !== null && /^https?:\/\//iu.test(link[2])) {
            nodes.push(h('a', {
              key,
              href: link[2],
              target: '_blank',
              rel: 'noreferrer noopener',
              className: 'grillans_popLink'
            }, link[1]));
          } else {
            nodes.push(token);
          }
        } else {
          nodes.push(h('em', { key }, token.slice(1, -1)));
        }
        index += 1;
        last = match.index + token.length;
      }
      if (last < text.length) nodes.push(text.slice(last));
      return nodes;
    }

    /** 最小 Markdown 块：段落、无序/有序列表、标题；每个非空行一段（保留原始换行） */
    function renderMarkdown(text, keyBase) {
      const lines = String(text).split('\n');
      const blocks = [];
      let list = null;
      const flushList = () => {
        if (list === null) return;
        const items = list.items;
        blocks.push(h(list.ordered ? 'ol' : 'ul', {
          key: `${keyBase}:list${blocks.length}`,
          className: 'grillans_popList'
        }, items.map((item, index) => h('li', { key: `${keyBase}:li${index}` },
          renderInlineMarkdown(item, `${keyBase}:li${index}`)))));
        list = null;
      };
      for (const line of lines) {
        const trimmed = line.trim();
        if (trimmed === '') {
          flushList();
          continue;
        }
        const ordered = /^\d+[.)]\s+/.exec(trimmed);
        const unordered = /^[-*]\s+/.exec(trimmed);
        if (ordered !== null || unordered !== null) {
          const orderedFlag = ordered !== null;
          if (list !== null && list.ordered !== orderedFlag) flushList();
          if (list === null) list = { ordered: orderedFlag, items: [] };
          list.items.push(trimmed.replace(/^(\d+[.)]|[-*])\s+/u, ''));
          continue;
        }
        flushList();
        const heading = /^#{1,6}\s+(.+)$/u.exec(trimmed);
        if (heading !== null) {
          blocks.push(h('p', { key: `${keyBase}:h${blocks.length}`, className: 'grillans_popHead' },
            renderInlineMarkdown(heading[1], `${keyBase}:h${blocks.length}`)));
          continue;
        }
        blocks.push(h('p', { key: `${keyBase}:p${blocks.length}`, className: 'grillans_popPara' },
          renderInlineMarkdown(line, `${keyBase}:p${blocks.length}`)));
      }
      flushList();
      return blocks;
    }

    /**
     * 已答气泡的会话节点定义：从 grill_round 的调用参数（题面）与结果（answers）派生。
     * 与官方即时已答气泡同款做法——不写会话、不喂模型；刷新/重开后由历史事件重建。
     * 只有答案批次完整（题数与 id 一一对应）才发布节点；取消/中断/迟到结果保持工具行。
     */
    const grillAnswerDefinition = {
      kind: GRILL_ANSWER_KIND,
      target: 'chat',
      match(event) {
        if (event.type === 'tool/call' && event.data.name === 'grill_round') {
          return { id: String(event.data.callId), role: 'start' };
        }
        if (event.type === 'tool/ptc-dispatch-start' && event.data.name === 'grill_round') {
          return { id: String(event.data.subCallId), role: 'start' };
        }
        if (event.type === 'tool/ptc-dispatch' && event.data.name === 'grill_round') {
          return { id: String(event.data.subCallId), role: 'update' };
        }
        // 原生 tool/result 不带工具名：只挂 update；只有同名 callId 的 start 建立过上下文才生效
        if (event.type === 'tool/result' && event.surfaceOp === 'append'
          && isRecord(event.data.message) && isRecord(event.data.message.source)
          && typeof event.data.message.source.callId === 'string') {
          return { id: event.data.message.source.callId, role: 'update' };
        }
        return null;
      },
      start(_context, match) {
        const event = match.event;
        const args = event.type === 'tool/call' ? jsonValue(event.data.arguments) : event.data.arguments;
        return { questions: callQuestionsOf(args), answers: undefined, seq: 0, time: 0, callId: '' };
      },
      update(context, match) {
        const state = context.state;
        if (state === undefined || state.questions === null) return state;
        let message;
        let callId;
        if (match.event.type === 'tool/result') {
          message = match.event.data.message;
          callId = message.source.callId;
        } else if (match.event.type === 'tool/ptc-dispatch') {
          message = match.event.data;
          callId = match.event.data.subCallId;
        } else {
          return state;
        }
        const answers = resultAnswersOf(state.questions, message);
        if (answers === undefined) return state;
        return { ...state, answers, seq: match.event.seq, time: match.event.time, callId: String(callId) };
      },
      buildViewNode(context) {
        const state = context.state;
        if (state === undefined || state.answers === undefined) return null;
        return {
          key: context.key,
          id: context.id,
          kind: GRILL_ANSWER_KIND,
          target: 'chat',
          anchorSeq: state.seq,
          location: context.start?.location ?? { kind: 'unresolved' },
          groupTree: 'turn',
          visibility: 'visible',
          data: {
            callId: state.callId,
            time: state.time,
            questions: state.questions,
            answers: state.answers
          }
        };
      }
    };

    /** 已答气泡视图：右对齐、静态展开每题 Q/A；点题行弹出该题完整内容（正文/选项/答案） */
    function GrillAnswerBubble(props) {
      const node = props.node;
      const data = isRecord(node) && isRecord(node.data) ? node.data : null;
      const zh = useGrillLang() === 'zh';
      const [copied, setCopied] = useState(false);
      const [openId, setOpenId] = useState(null);
      const [anchor, setAnchor] = useState(null);
      const [detailOpen, setDetailOpen] = useState(false);
      const popRef = useRef(null);
      const triggerRef = useRef(null);

      // 弹窗打开时：Esc、外部点击、滚动、窗口尺寸变化都关闭（弹窗内部滚动除外）
      useEffect(() => {
        if (openId === null) return undefined;
        const inside = (target) => target instanceof Node && (
          (popRef.current !== null && popRef.current.contains(target))
          || (triggerRef.current !== null && triggerRef.current.contains(target))
        );
        const onPointerDown = (event) => { if (!inside(event.target)) setOpenId(null); };
        const onKeyDown = (event) => {
          if (event.key !== 'Escape') return;
          setOpenId(null);
          if (triggerRef.current !== null) triggerRef.current.focus();
        };
        const onScroll = (event) => { if (!inside(event.target)) setOpenId(null); };
        const onResize = () => setOpenId(null);
        document.addEventListener('pointerdown', onPointerDown, true);
        document.addEventListener('keydown', onKeyDown, true);
        document.addEventListener('scroll', onScroll, true);
        window.addEventListener('resize', onResize);
        return () => {
          document.removeEventListener('pointerdown', onPointerDown, true);
          document.removeEventListener('keydown', onKeyDown, true);
          document.removeEventListener('scroll', onScroll, true);
          window.removeEventListener('resize', onResize);
        };
      }, [openId]);

      if (data === null || !Array.isArray(data.questions) || !Array.isArray(data.answers)) return null;
      const label = zh ? 'Grill 问答 · 已答' : 'Grill Q&A · Answered';
      const copyText = grillAnswerCopyText(data, zh);
      const timeText = formatBubbleTime(data.time);

      const toggleQuestion = (event, questionId) => {
        if (openId === questionId) {
          setOpenId(null);
          return;
        }
        triggerRef.current = event.currentTarget;
        setAnchor(event.currentTarget.getBoundingClientRect());
        setDetailOpen(false);
        setOpenId(questionId);
      };

      // 弹窗：题行下方；下方放不下就翻到上方；宽 320–420、最高 50vh、内部滚动
      let popover = null;
      if (openId !== null && anchor !== null) {
        const question = data.questions.find((item) => item.id === openId);
        if (question !== undefined) {
          const viewportWidth = typeof window === 'undefined' ? 1024 : window.innerWidth;
          const viewportHeight = typeof window === 'undefined' ? 768 : window.innerHeight;
          const width = Math.min(420, viewportWidth - 32);
          const left = Math.min(Math.max(anchor.left, 16), viewportWidth - width - 16);
          const spaceBelow = viewportHeight - anchor.bottom - 16;
          const placeAbove = spaceBelow < 280 && anchor.top > 280;
          const style = {
            left: `${left}px`,
            width: `${width}px`,
            maxHeight: `${Math.max(160, Math.min(viewportHeight * 0.5, viewportHeight - 32))}px`,
            ...(placeAbove ? { bottom: `${viewportHeight - anchor.top + 8}px` } : { top: `${anchor.bottom + 8}px` })
          };
          const selected = new Set(data.answers.find((item) => item.id === question.id)?.selected ?? []);
          const answer = answerTextOf(data, question.id, zh);
          const detail = typeof question.detail === 'string' ? question.detail : '';
          const longDetail = detail !== '' && (detail.split('\n').length > 6 || detail.length > 280);
          popover = h('div', {
            key: 'popover',
            ref: popRef,
            className: 'grillans_pop',
            role: 'dialog',
            'aria-label': question.question,
            style
          },
            h('div', { className: 'grillans_popTitle' }, question.question),
            detail !== '' && h('div', {
              className: 'grillans_popDetail' + (longDetail && !detailOpen ? ' grillans_popClamp' : '')
            }, renderMarkdown(detail, 'detail')),
            longDetail && h('button', {
              type: 'button',
              className: 'grillans_popMore',
              onClick: () => setDetailOpen(!detailOpen)
            }, detailOpen ? (zh ? '收起' : 'Show less') : (zh ? '展开全文' : 'Show more')),
            Array.isArray(question.options) && question.options.length > 0 && h('ul', { className: 'grillans_popOptions' },
              question.options.map((option, index) => {
                const isSelected = selected.has(option.label);
                return h('li', {
                  key: `${index}:${option.label}`,
                  className: 'grillans_popOption' + (isSelected ? ' grillans_popOptionSelected' : '')
                },
                  h('span', {
                    className: 'grillans_popDot' + (isSelected ? ' grillans_popDotOn' : ''),
                    'aria-hidden': 'true'
                  }),
                  h('div', { className: 'grillans_popOptionBody' },
                    h('span', { className: 'grillans_popOptionLabel' }, stripRecommended(option.label)),
                    typeof option.description === 'string' && option.description !== ''
                      && h('span', { className: 'grillans_popOptionDesc' }, stripRecommended(option.description))));
              })),
            h('div', { className: 'grillans_popAnswer' },
              h('span', { className: 'grillans_popAnswerLabel' }, zh ? '你的回答' : 'Your answer'),
              answer === '' ? (zh ? '（跳过）' : '(skipped)') : answer));
        }
      }

      return h('div', {
        className: 'grillans_row',
        'data-grill-answer': String(data.callId ?? ''),
        role: 'group',
        'aria-label': label
      },
        h('div', { className: 'grillans_bubble' },
          h('span', { className: 'grillans_label' }, label),
          h('dl', { className: 'grillans_details' },
            data.questions.map((question) => {
              const answer = answerTextOf(data, question.id, zh);
              return h('div', {
                key: question.id,
                className: 'grillans_item',
                role: 'button',
                tabIndex: 0,
                'aria-expanded': openId === question.id ? 'true' : 'false',
                'aria-label': question.question,
                onClick: (event) => toggleQuestion(event, question.id),
                onKeyDown: (event) => {
                  if (event.key !== 'Enter' && event.key !== ' ') return;
                  event.preventDefault();
                  toggleQuestion(event, question.id);
                }
              },
                h('dt', { className: 'grillans_question' }, question.question),
                h('dd', { className: 'grillans_answer' },
                  h('span', { className: 'grillans_answerLabel' }, zh ? '答：' : 'A: '),
                  answer === '' ? (zh ? '（跳过）' : '(skipped)') : answer));
            }))),
        h('div', { className: 'grillans_actions' },
          timeText !== '' && h('span', { className: 'grillans_time' }, timeText),
          h('button', {
            type: 'button',
            className: 'grillans_action',
            title: copied ? (zh ? '已复制' : 'Copied') : (zh ? '复制' : 'Copy'),
            onClick: () => {
              copyToClipboard(copyText).then((ok) => {
                if (!ok) return;
                setCopied(true);
                window.setTimeout(() => { setCopied(false); }, 1000);
              });
            }
          }, copied ? (zh ? '已复制' : 'Copied') : (zh ? '复制' : 'Copy'))),
        popover !== null && (ReactDOM !== null && typeof ReactDOM.createPortal === 'function'
          ? ReactDOM.createPortal(popover, document.body)
          : popover)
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
            revealPanel: (callId) => ctx.get('userQuestionPanels')?.reveal(sessionId, callId) ?? false,
            // 打开官方的只读「已答卡」（任意 callId 通用）；能力缺失时返回 false，行内退回列表
            reviewAnswers: (callId, record) => {
              const panels = ctx.get('userQuestionPanels');
              return panels !== undefined && panels !== null && typeof panels.review === 'function'
                ? panels.review(sessionId, callId, record) === true
                : false;
            }
          })
        }, GrillRoundRow));

        // 已答气泡：把 grill_round 的问答渲染成对话里的右对齐「已答」气泡（官方即时已答气泡同款）。
        // 依赖客户端会话节点服务 uiConversation；旧版 DSH 没有该服务时这里等不到，静默跳过，
        // 工具行照常提供「查看回答」。
        ctx.inject(['uiConversation'], (scope) => {
          const uiConversation = scope.uiConversation;
          const register = uiConversation !== undefined && uiConversation.events !== undefined
            ? uiConversation.events.register
            : undefined;
          if (typeof register !== 'function') return;
          scope.effect(() => {
            const stop = register.call(uiConversation.events, grillAnswerDefinition);
            return () => {
              if (typeof stop === 'function') stop();
            };
          }, 'dsh-grill-deck: answer bubble definition');
          scope.slots.inject('conversation.chat.node', () => scope.slots.register({
            name: 'conversation.chat.node',
            key: GRILL_ANSWER_KIND
          }, GrillAnswerBubble));
        });
      }
    };
  }
});
