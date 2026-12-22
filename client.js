window.__ModuleLoader__.load({
  id: 'dsh-history-search',
  factory(require) {
    const React = require('react');
    const { useState, useEffect, useCallback, useRef, useMemo } = React;
    const h = React.createElement;

    const NS = 'dsh-history-search';
    const PANEL_ID = 'history-search';
    const DEBOUNCE_MS = 250;
    const CONV_DEBOUNCE_MS = 160;
    const MAX_QUERY_UNITS = 500;

    const dictionaries = {
      en: {
        title: 'History search',
        subtitle: 'Find keywords in past conversations',
        placeholder: 'Type a keyword to search messages…',
        clear: 'Clear search',
        searching: 'Searching…',
        hint: 'Enter a keyword to search user and assistant messages in visible conversations.',
        results: '{count} matching conversation(s)',
        empty: 'No conversations contain “{query}”',
        more: 'More matches exist — refine your keyword to narrow the results.',
        error: 'Search failed: {message}',
        open: 'Open conversation and jump to the match',
        untitled: 'Untitled conversation',
        justNow: 'just now',
        minutesAgo: '{count}m ago',
        hoursAgo: '{count}h ago',
        daysAgo: '{count}d ago',
        'conv.open': 'Search in this conversation',
        'conv.placeholder': 'Search this conversation',
        'conv.prev': 'Previous match',
        'conv.next': 'Next match',
        'conv.close': 'Close search',
        'conv.none': 'No matches',
        'conv.failed': 'Search failed',
        'settings.nav': 'History search',
        'settings.title': 'History search settings',
        'settings.shortcut.title': 'Conversation search shortcut',
        'settings.shortcut.hint': 'Press a combination anywhere to open the quick-search dialog, where you can choose this conversation or all conversations. Choose a combination that your browser/app does not reserve.',
        'settings.shortcut.current': 'Current shortcut',
        'settings.shortcut.record': 'Record…',
        'settings.shortcut.recording': 'Press keys…',
        'settings.shortcut.cancel': 'Cancel',
        'settings.shortcut.reset': 'Reset to default',
        'settings.shortcut.saved': 'Shortcut saved',
        'settings.index.title': 'Search index',
        'settings.index.path': 'Location',
        'settings.index.size': 'Size',
        'settings.index.sessions': 'Indexed sessions',
        'settings.index.messages': 'Indexed messages',
        'settings.index.rebuild': 'Rebuild index',
        'settings.index.rebuilding': 'Rebuilding…',
        'settings.index.help': 'The index is a derived cache. Deleting or rebuilding it is safe; it is recreated from your local session logs.',
        'settings.error': 'Could not load settings',
        'settings.none': 'no combination',
        'quick.placeholder': 'Search conversations…',
        'quick.hint': 'Enter to open · ↑↓ to navigate · Esc to close',
        'quick.noSession': 'No active conversation',
        'settings.highlight.title': 'Highlight color',
        'settings.highlight.hint': 'Choose the color used to highlight matched keywords. Leave it on theme to follow the host accent.',
        'settings.highlight.theme': 'Follow theme',
        'settings.highlight.custom': 'Custom color',
        'settings.highlight.reset': 'Use theme color',
        'settings.history.title': 'Search history',
        'settings.history.count': '{count} recent search(es)',
        'settings.history.clear': 'Clear history',
        'settings.history.empty': 'No recent searches',
        'quick.recent': 'Recent searches',
        'settings.indexDir.title': 'Index location',
        'settings.indexDir.hint': 'Choose where the derived search index is stored. Use an absolute path or start with ~. Settings and search history stay in the default location.',
        'settings.indexDir.current': 'Current directory',
        'settings.indexDir.placeholder': '/absolute/path or ~/folder',
        'settings.indexDir.apply': 'Apply',
        'settings.indexDir.reset': 'Use default',
        'settings.indexDir.applied': 'Index location saved',
      },
      zh: {
        title: '历史对话搜索',
        subtitle: '按关键词查找历史对话内容',
        placeholder: '输入关键词，搜索用户与助手消息…',
        clear: '清空搜索',
        searching: '正在搜索…',
        hint: '输入关键词，搜索可见历史对话中的用户与助手消息。',
        results: '找到 {count} 个相关会话',
        empty: '没有找到包含「{query}」的对话',
        more: '还有更多匹配结果，请输入更具体的关键词以缩小范围。',
        error: '搜索失败：{message}',
        open: '打开会话并定位到命中消息',
        untitled: '未命名会话',
        justNow: '刚刚',
        minutesAgo: '{count} 分钟前',
        hoursAgo: '{count} 小时前',
        daysAgo: '{count} 天前',
        'conv.open': '在会话中搜索',
        'conv.placeholder': '搜索当前会话…',
        'conv.prev': '上一个匹配',
        'conv.next': '下一个匹配',
        'conv.close': '关闭搜索',
        'conv.none': '无匹配',
        'conv.failed': '搜索失败',
        'settings.nav': '历史对话搜索',
        'settings.title': '历史对话搜索设置',
        'settings.shortcut.title': '会话搜索快捷键',
        'settings.shortcut.hint': '在任何界面按下组合键即可打开快速搜索框，可切换「当前会话」或「全部对话」。请选择未被浏览器或应用占用的组合。',
        'settings.shortcut.current': '当前快捷键',
        'settings.shortcut.record': '录制…',
        'settings.shortcut.recording': '请按键…',
        'settings.shortcut.cancel': '取消',
        'settings.shortcut.reset': '恢复默认',
        'settings.shortcut.saved': '快捷键已保存',
        'settings.index.title': '搜索索引',
        'settings.index.path': '位置',
        'settings.index.size': '大小',
        'settings.index.sessions': '已索引会话',
        'settings.index.messages': '已索引消息',
        'settings.index.rebuild': '重建索引',
        'settings.index.rebuilding': '正在重建…',
        'settings.index.help': '索引是可重建的派生缓存，删除或重建都安全，会重新从本机会话日志生成。',
        'settings.error': '无法加载设置',
        'settings.none': '未设置',
        'quick.placeholder': '搜索对话内容…',
        'quick.hint': '回车打开 · ↑↓ 选择 · Esc 关闭',
        'quick.noSession': '当前没有会话',
        'settings.highlight.title': '高亮颜色',
        'settings.highlight.hint': '选择命中关键词的高亮颜色。选择「跟随主题」则使用宿主强调色。',
        'settings.highlight.theme': '跟随主题',
        'settings.highlight.custom': '自定义颜色',
        'settings.highlight.reset': '使用主题颜色',
        'settings.history.title': '搜索历史',
        'settings.history.count': '最近 {count} 条搜索',
        'settings.history.clear': '清空历史',
        'settings.history.empty': '暂无搜索历史',
        'quick.recent': '最近搜索',
        'settings.indexDir.title': '索引位置',
        'settings.indexDir.hint': '选择派生搜索索引的存放目录。可使用绝对路径或以 ~ 开头。设置与搜索历史仍保存在默认位置。',
        'settings.indexDir.current': '当前目录',
        'settings.indexDir.placeholder': '/绝对路径 或 ~/目录',
        'settings.indexDir.apply': '应用',
        'settings.indexDir.reset': '使用默认位置',
        'settings.indexDir.applied': '索引位置已保存',
      },
    };

    const css = {
      root: {
        height: '100%', display: 'flex', flexDirection: 'column',
        background: 'var(--dsw-alias-bg-base)', color: 'var(--dsw-alias-label-primary)',
        fontFamily: 'inherit', overflow: 'hidden',
      },
      header: {
        padding: '22px 28px 10px', borderBottom: '1px solid var(--dsw-alias-border-l1)',
        flexShrink: 0,
      },
      title: { margin: 0, fontSize: 18, fontWeight: 600, lineHeight: '26px' },
      subtitle: {
        margin: '4px 0 0', fontSize: 12, lineHeight: '18px',
        color: 'var(--dsw-alias-label-secondary)',
      },
      controls: { padding: '16px 28px 8px', flexShrink: 0 },
      searchBox: { position: 'relative', maxWidth: 860, margin: '0 auto' },
      input: {
        width: '100%', height: 38, boxSizing: 'border-box',
        padding: '0 38px 0 12px', borderRadius: 8,
        border: '1px solid var(--dsw-alias-border-l2)',
        background: 'var(--dsw-alias-bg-layer-1)',
        color: 'var(--dsw-alias-label-primary)',
        fontSize: 13, fontFamily: 'inherit', outline: 'none',
      },
      clear: {
        position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)',
        width: 24, height: 24, display: 'flex', alignItems: 'center', justifyContent: 'center',
        border: 'none', borderRadius: 6, background: 'transparent',
        color: 'var(--dsw-alias-label-secondary)', cursor: 'pointer', fontSize: 15,
      },
      progress: {
        height: 2, margin: '8px auto 0', maxWidth: 860, borderRadius: 2, overflow: 'hidden',
        background: 'var(--dsw-alias-border-l1)',
      },
      progressBar: {
        width: '35%', height: '100%', borderRadius: 2,
        background: 'var(--dsw-alias-brand-primary)',
        animation: 'dsh-history-search-slide 1.1s ease-in-out infinite',
      },
      body: { flex: 1, overflowY: 'auto', padding: '8px 28px 32px' },
      inner: { maxWidth: 860, margin: '0 auto' },
      metaRow: {
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        fontSize: 12, color: 'var(--dsw-alias-label-secondary)', margin: '4px 0 12px',
      },
      list: { display: 'flex', flexDirection: 'column', gap: 8 },
      item: {
        display: 'block', width: '100%', textAlign: 'left', cursor: 'pointer',
        padding: '12px 14px', borderRadius: 10,
        border: '1px solid var(--dsw-alias-border-l1)',
        color: 'var(--dsw-alias-label-primary)', fontFamily: 'inherit',
      },
      itemHead: {
        display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12,
      },
      itemTitle: {
        fontSize: 14, fontWeight: 600, overflow: 'hidden',
        textOverflow: 'ellipsis', whiteSpace: 'nowrap',
      },
      itemTime: {
        fontSize: 11, flexShrink: 0, color: 'var(--dsw-alias-label-secondary)',
      },
      snippet: {
        margin: '6px 0 0', fontSize: 12, lineHeight: '18px',
        color: 'var(--dsw-alias-label-secondary)', wordBreak: 'break-word',
      },
      mark: {
        background: 'transparent', color: 'var(--dsw-alias-brand-primary)', fontWeight: 600,
      },
      notice: {
        marginTop: 14, padding: '10px 14px', borderRadius: 8, fontSize: 12, lineHeight: '18px',
        border: '1px solid var(--dsw-alias-border-l1)',
        background: 'var(--dsw-alias-bg-layer-2)',
        color: 'var(--dsw-alias-label-secondary)',
      },
      error: {
        marginTop: 14, padding: '10px 14px', borderRadius: 8, fontSize: 12, lineHeight: '18px',
        border: '1px solid var(--dsw-alias-border-l1)',
        background: 'var(--dsw-alias-bg-layer-2)',
        color: 'var(--dsw-alias-state-error-primary)',
      },
      empty: {
        padding: '48px 16px', textAlign: 'center', fontSize: 13, lineHeight: '20px',
        color: 'var(--dsw-alias-label-secondary)',
      },
      headerButton: {
        width: 28, height: 28, padding: 0, flexShrink: 0,
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
        border: 'none', borderRadius: 6, background: 'transparent',
        color: 'var(--dsw-alias-label-secondary)', cursor: 'pointer',
      },
      searchBar: {
        display: 'flex', alignItems: 'center', gap: 3, height: 28, flexShrink: 0,
        padding: '0 3px 0 8px', boxSizing: 'border-box', borderRadius: 6,
        border: '1px solid var(--dsw-alias-border-l2)',
        background: 'var(--dsw-alias-bg-layer-1)', color: 'var(--dsw-alias-label-primary)',
      },
      convInput: {
        width: 132, height: 24, padding: 0, border: 'none', outline: 'none',
        background: 'transparent', color: 'var(--dsw-alias-label-primary)',
        fontSize: 12, fontFamily: 'inherit',
      },
      convCount: {
        fontSize: 11, color: 'var(--dsw-alias-label-secondary)',
        whiteSpace: 'nowrap', minWidth: 30, textAlign: 'center', fontVariantNumeric: 'tabular-nums',
      },
      convCountError: { color: 'var(--dsw-alias-state-error-primary)' },
      navButton: {
        width: 22, height: 22, padding: 0, flexShrink: 0,
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
        border: 'none', borderRadius: 4, background: 'transparent',
        color: 'var(--dsw-alias-label-secondary)', cursor: 'pointer', fontSize: 12,
      },
      navButtonDisabled: { opacity: 0.4, cursor: 'default' },
      settingsRoot: { padding: '10px 0 32px', color: 'var(--dsw-alias-label-primary)' },
      settingsSection: {
        marginBottom: 24, padding: '16px 18px', borderRadius: 10,
        border: '1px solid var(--dsw-alias-border-l1)',
        background: 'var(--dsw-alias-bg-layer-1)',
      },
      settingsHeading: { margin: '0 0 6px', fontSize: 15, fontWeight: 600 },
      settingsText: {
        margin: '0 0 14px', fontSize: 12, lineHeight: '18px',
        color: 'var(--dsw-alias-label-secondary)',
      },
      settingsRow: {
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        gap: 12, minHeight: 30, fontSize: 12, lineHeight: '18px',
        padding: '6px 0', borderBottom: '1px solid var(--dsw-alias-border-l1)',
      },
      settingsKey: { color: 'var(--dsw-alias-label-secondary)', flexShrink: 0 },
      settingsValue: {
        textAlign: 'right', wordBreak: 'break-all', color: 'var(--dsw-alias-label-primary)',
        fontVariantNumeric: 'tabular-nums',
      },
      settingsActions: { display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' },
      settingsButton: {
        padding: '5px 12px', borderRadius: 6, fontSize: 12, fontFamily: 'inherit',
        border: '1px solid var(--dsw-alias-border-l2)',
        background: 'var(--dsw-alias-bg-layer-2)',
        color: 'var(--dsw-alias-label-primary)', cursor: 'pointer',
      },
      settingsInput: {
        padding: '4px 10px', borderRadius: 6, fontSize: 12, fontFamily: 'inherit',
        border: '1px solid var(--dsw-alias-brand-primary)',
        background: 'var(--dsw-alias-bg-layer-2)',
        color: 'var(--dsw-alias-label-primary)', minWidth: 120, textAlign: 'center',
      },
      settingsNotice: {
        marginTop: 10, fontSize: 12, lineHeight: '18px',
        color: 'var(--dsw-alias-state-success-primary)',
      },
      settingsError: {
        marginTop: 10, fontSize: 12, lineHeight: '18px',
        color: 'var(--dsw-alias-state-error-primary)',
      },
      overlayBackdrop: {
        position: 'fixed', inset: 0, zIndex: 2147483000,
        display: 'flex', alignItems: 'flex-start', justifyContent: 'center',
        paddingTop: '12vh', background: 'color-mix(in srgb, var(--dsw-alias-bg-base) 60%, transparent)',
        pointerEvents: 'auto',
      },
      overlayDialog: {
        width: 'min(640px, calc(100vw - 32px))', maxHeight: '70vh',
        display: 'flex', flexDirection: 'column', overflow: 'hidden',
        borderRadius: 12, border: '1px solid var(--dsw-alias-border-l2)',
        background: 'var(--dsw-alias-bg-overlay)',
        color: 'var(--dsw-alias-label-primary)',
        boxShadow: '0 18px 50px color-mix(in srgb, var(--dsw-alias-bg-base) 70%, transparent)',
        fontFamily: 'inherit', fontSize: 13,
      },
      overlayHead: {
        display: 'flex', alignItems: 'center', gap: 8,
        padding: '12px 16px', borderBottom: '1px solid var(--dsw-alias-border-l1)',
      },
      overlayInput: {
        flex: 1, minWidth: 0, height: 32, padding: '0 8px',
        borderRadius: 6, border: '1px solid var(--dsw-alias-border-l2)',
        background: 'var(--dsw-alias-bg-layer-1)',
        color: 'var(--dsw-alias-label-primary)',
        fontFamily: 'inherit', fontSize: 14, outline: 'none',
      },
      overlayBody: { flex: 1, overflowY: 'auto', padding: '8px 12px 12px' },
      overlayRow: {
        display: 'block', width: '100%', textAlign: 'left', cursor: 'pointer',
        padding: '10px 12px', borderRadius: 8,
        border: '1px solid transparent',
        background: 'transparent', color: 'var(--dsw-alias-label-primary)',
        fontFamily: 'inherit',
      },
      overlayRowActive: {
        borderColor: 'var(--dsw-alias-border-l2)',
        background: 'var(--dsw-alias-bg-layer-2)',
      },
      overlayMeta: {
        padding: '2px 16px 10px', fontSize: 11, lineHeight: '16px',
        color: 'var(--dsw-alias-label-secondary)',
      },
    };

    const panelCss = [
      '@keyframes dsh-history-search-slide {0%{transform:translateX(-100%)}100%{transform:translateX(300%)}}',
      '.dsh-hs-input:focus-visible,.dsh-hs-clear:focus-visible,.dsh-hs-item:focus-visible,.dsh-hs-header-btn:focus-visible,.dsh-hs-nav:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}',
      '.dsh-hs-item{background:var(--dsw-alias-bg-layer-1)}',
      '.dsh-hs-item:hover{background:var(--dsw-alias-bg-layer-2)}',
      '.dsh-hs-header-btn:hover,.dsh-hs-nav:hover:not(:disabled){background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}',
      '.dsh-hs-searchbar:focus-within{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}',
      '.dsh-hs-settings-btn:focus-visible,.dsh-hs-settings-input:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}',
      '.dsh-hs-quick-input:focus-visible,.dsh-hs-quick-row:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}',
    ].join('\n');

    /** CSS for the Custom Highlight API ranges; a null color follows the theme accent. */
    function highlightCss(color) {
      if (!color) {
        return [
          '::highlight(dsh-history-search-match){background-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 26%,transparent);color:inherit;}',
          '::highlight(dsh-history-search-current){background-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-base);}',
        ].join('\n');
      }
      const value = String(color).toLowerCase();
      const red = parseInt(value.slice(1, 3), 16);
      const green = parseInt(value.slice(3, 5), 16);
      const blue = parseInt(value.slice(5, 7), 16);
      const luminance = (0.299 * red + 0.587 * green + 0.114 * blue) / 255;
      const ink = luminance > 0.6 ? '#000000' : '#ffffff';
      return [
        `::highlight(dsh-history-search-match){background-color:${value}40;color:inherit;}`,
        `::highlight(dsh-history-search-current){background-color:${value};color:${ink};}`,
      ].join('\n');
    }

    /** Keep the controlled input and RPC payload inside the session.search wire bound. */
    function sanitizeQuery(value) {
      const clean = String(value || '').replaceAll('\0', '');
      if (clean.length <= MAX_QUERY_UNITS) return clean;
      let end = MAX_QUERY_UNITS;
      const last = clean.charCodeAt(end - 1);
      const next = clean.charCodeAt(end);
      if (last >= 0xD800 && last <= 0xDBFF && next >= 0xDC00 && next <= 0xDFFF) end--;
      return clean.slice(0, end);
    }

    function escapeRegExp(part) {
      return part.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');
    }

    function queryRegExp(query, flags) {
      const trimmed = String(query || '').trim();
      if (!trimmed) return null;
      try {
        return new RegExp(trimmed.split(/\s+/u).map(escapeRegExp).join('\\s+'), flags);
      } catch (error) {
        return null;
      }
    }

    function highlight(text, query) {
      const source = String(text || '').replace(/\s+/gu, ' ').trim();
      const pattern = queryRegExp(query, 'giu');
      if (!pattern) return source;
      const parts = [];
      let last = 0;
      let match = pattern.exec(source);
      while (match !== null) {
        if (match[0].length === 0) {
          pattern.lastIndex++;
        } else {
          if (match.index > last) parts.push(source.slice(last, match.index));
          parts.push(h('mark', { key: parts.length, style: css.mark }, match[0]));
          last = match.index + match[0].length;
        }
        match = pattern.exec(source);
      }
      if (last === 0) return source;
      if (last < source.length) parts.push(source.slice(last));
      return parts;
    }

    function relativeTime(ts, t) {
      if (!ts) return '';
      const diff = Date.now() - ts;
      if (diff < 60_000) return t('justNow');
      if (diff < 3_600_000) return t('minutesAgo', { count: Math.floor(diff / 60_000) });
      if (diff < 86_400_000) return t('hoursAgo', { count: Math.floor(diff / 3_600_000) });
      return t('daysAgo', { count: Math.floor(diff / 86_400_000) });
    }

    /** Human-readable keycaps for a physical shortcut binding. */
    function formatShortcut(binding) {
      if (!binding) return '';
      const mac = /darwin|mac|iphone|ipad/iu.test(typeof navigator !== 'undefined' ? navigator.platform : '');
      const symbols = mac
        ? { meta: '⌘', ctrl: '⌃', alt: '⌥', shift: '⇧' }
        : { meta: 'Meta', ctrl: 'Ctrl', alt: 'Alt', shift: 'Shift' };
      const parts = [];
      if (binding.ctrl) parts.push(symbols.ctrl);
      if (binding.alt) parts.push(symbols.alt);
      if (binding.shift) parts.push(symbols.shift);
      if (binding.meta) parts.push(symbols.meta);
      const code = String(binding.code || '');
      const key = code.startsWith('Key') ? code.slice(3)
        : code.startsWith('Digit') ? code.slice(5)
          : code === 'Space' ? 'Space'
            : code === 'Escape' ? 'Esc'
              : code.startsWith('Arrow') ? code.slice(5) : code;
      parts.push(mac ? key : key.toUpperCase());
      return parts.join(mac ? '' : '+');
    }

    /** Compare a keyboard event to a physical shortcut binding. */
    function matchesShortcut(event, binding) {
      if (!binding) return false;
      if (event.code !== binding.code) return false;
      return event.ctrlKey === binding.ctrl
        && event.metaKey === binding.meta
        && event.altKey === binding.alt
        && event.shiftKey === binding.shift;
    }

    /**
     * Scroll to the next/previous visible text occurrence inside the conversation scroller.
     * Chat virtualizes rows, so DOM-based navigation is more reliable than relying on
     * a node key that may not be mounted yet.
     */
    function scrollToVisibleMatch(direction, query) {
      const scroller = typeof document !== 'undefined'
        ? document.querySelector('[data-conversation-scroll]')
        : null;
      if (!scroller || !query) return false;
      const pattern = queryRegExp(query, 'iu');
      if (!pattern) return false;
      const walker = document.createTreeWalker(scroller, NodeFilter.SHOW_TEXT);
      const elements = [];
      let node;
      while ((node = walker.nextNode()) !== null) {
        if (!pattern.test(node.nodeValue || '')) continue;
        const element = node.parentElement;
        if (element && scroller.contains(element) && !elements.includes(element)) elements.push(element);
      }
      if (elements.length === 0) return false;
      elements.sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top);
      const box = scroller.getBoundingClientRect();
      const center = box.top + box.height / 2;
      let target;
      if (direction > 0) {
        target = elements.find(element => element.getBoundingClientRect().top > center + 4) || elements[0];
      } else {
        target = [...elements].reverse().find(element => element.getBoundingClientRect().bottom < center - 4)
          || elements[elements.length - 1];
      }
      if (!target) return false;
      try {
        target.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'smooth' });
      } catch (error) {
        try { target.scrollIntoView(); } catch (inner) { return false; }
      }
      return true;
    }

    function createStore(initial) {
      let value = initial;
      const listeners = new Set();
      return {
        get: () => value,
        set(next) {
          if (value === next) return;
          value = next;
          for (const listener of [...listeners]) listener();
        },
        subscribe(listener) {
          listeners.add(listener);
          return () => { listeners.delete(listener); };
        },
      };
    }

    /**
     * DOM-only highlight/navigation controller using the CSS Custom Highlight API.
     * It never mutates conversation markup: ranges are registered in CSS.highlights,
     * and hidden folded rows are revealed through the chat's own beforematch listener.
     */
    function createHighlighter() {
      const MATCH = 'dsh-history-search-match';
      const CURRENT = 'dsh-history-search-current';
      let state = null;
      let observer = null;
      let frame = 0;

      const supported = () => typeof CSS !== 'undefined' && CSS.highlights !== undefined && typeof Highlight === 'function';

      const clearHighlights = () => {
        if (typeof CSS === 'undefined' || CSS.highlights === undefined) return;
        try {
          CSS.highlights.delete(MATCH);
          CSS.highlights.delete(CURRENT);
        } catch (error) { /* unsupported registry */ }
      };

      const findColumn = () => {
        if (typeof document === 'undefined') return null;
        const columns = document.querySelectorAll('[data-chat-flow]');
        for (const column of columns) {
          const rect = column.getBoundingClientRect();
          if (rect.width > 0 && rect.height > 0) return column;
        }
        return columns.length > 0 ? columns[0] : null;
      };

      const selectorForKey = (key) => {
        const escaped = String(key).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
        return `[data-chat-node-key="${escaped}"]`;
      };

      const findNodeElements = (key) => {
        const column = findColumn();
        if (!column) return [];
        try {
          return Array.from(column.querySelectorAll(selectorForKey(key)));
        } catch (error) {
          return [];
        }
      };

      const collectRanges = (root, pattern, sink, budget) => {
        if (budget <= 0) return 0;
        let used = 0;
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        let node;
        while ((node = walker.nextNode()) !== null && used < budget) {
          const text = node.nodeValue;
          if (!text || text.length === 0) continue;
          pattern.lastIndex = 0;
          let match = pattern.exec(text);
          while (match !== null) {
            if (match[0].length === 0) {
              pattern.lastIndex++;
            } else {
              try {
                const range = document.createRange();
                range.setStart(node, match.index);
                range.setEnd(node, match.index + match[0].length);
                sink.push(range);
                used++;
              } catch (error) { /* detached node */ }
            }
            if (used >= budget) break;
            match = pattern.exec(text);
          }
        }
        return used;
      };

      const apply = () => {
        clearHighlights();
        if (!state || !supported()) return;
        const column = findColumn();
        if (!column) return;
        const pattern = queryRegExp(state.query, 'giu');
        if (!pattern) return;
        const normal = [];
        const current = [];
        let budget = 4000;
        for (const entry of state.entries) {
          let elements;
          try {
            elements = column.querySelectorAll(selectorForKey(entry.key));
          } catch (error) {
            continue;
          }
          const sink = entry.current ? current : normal;
          for (const element of elements) {
            budget -= collectRanges(element, pattern, sink, budget);
            if (budget <= 0) break;
          }
          if (budget <= 0) break;
        }
        try {
          if (normal.length > 0) CSS.highlights.set(MATCH, new Highlight(...normal));
          if (current.length > 0) CSS.highlights.set(CURRENT, new Highlight(...current));
        } catch (error) { /* registry rejected ranges */ }
      };

      const schedule = () => {
        if (!state || frame) return;
        const run = () => {
          frame = 0;
          apply();
        };
        frame = typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function'
          ? window.requestAnimationFrame(run)
          : setTimeout(run, 16);
      };

      const setHighlight = (next) => {
        state = next;
        if (!next) {
          if (frame) {
            if (typeof window !== 'undefined' && typeof window.cancelAnimationFrame === 'function') window.cancelAnimationFrame(frame);
            else clearTimeout(frame);
            frame = 0;
          }
          if (observer) {
            observer.disconnect();
            observer = null;
          }
          clearHighlights();
          return;
        }
        if (!observer && typeof MutationObserver !== 'undefined' && typeof document !== 'undefined' && document.body) {
          observer = new MutationObserver(() => schedule());
          observer.observe(document.body, { subtree: true, childList: true, characterData: true });
        }
        schedule();
      };

      /** Expand folded rows holding a hit through the chat's own `beforematch` reveal listener. */
      const revealHidden = (element) => {
        const hiddenNodes = [];
        let node = element;
        while (node && node.nodeType === 1) {
          if (typeof node.hasAttribute === 'function' && node.hasAttribute('hidden')) hiddenNodes.push(node);
          if (typeof node.hasAttribute === 'function' && node.hasAttribute('data-chat-flow')) break;
          node = node.parentElement;
        }
        for (const hidden of hiddenNodes) {
          try { hidden.dispatchEvent(new Event('beforematch')); } catch (error) { /* ignore */ }
        }
      };

      const scrollToKey = (key) => {
        const elements = findNodeElements(key);
        if (elements.length === 0) return false;
        const pattern = state ? queryRegExp(state.query, 'iu') : null;
        const visible = elements.filter(element => {
          const rect = element.getBoundingClientRect();
          return rect.width > 0 && rect.height > 0;
        });
        const pool = visible.length > 0 ? visible : elements;
        const containing = pattern ? pool.find(element => pattern.test(element.textContent || '')) : null;
        const target = containing || pool[0];
        if (!target) return false;
        try {
          target.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'smooth' });
          return true;
        } catch (error) {
          try {
            target.scrollIntoView();
            return true;
          } catch (inner) {
            return false;
          }
        }
      };

      const dispose = () => {
        state = null;
        if (frame) {
          if (typeof window !== 'undefined' && typeof window.cancelAnimationFrame === 'function') window.cancelAnimationFrame(frame);
          else clearTimeout(frame);
          frame = 0;
        }
        if (observer) {
          observer.disconnect();
          observer = null;
        }
        clearHighlights();
      };

      return {
        setHighlight,
        clear: () => setHighlight(null),
        findNodeElement: key => findNodeElements(key)[0] || null,
        revealHidden,
        scrollToKey,
        dispose,
      };
    }

    function apply(ctx) {
      ctx.effect(() => ctx.locale.register(NS, dictionaries), 'history-search: dictionaries');
      const t = ctx.locale.bind(NS);
      const connection = ctx.get('connection');

      /** Remembers the last sidebar keyword so returning to the panel keeps the query. */
      const remembered = { query: '' };

      /** One-shot jump request from a sidebar result to the conversation view. */
      const directives = createStore(null);
      let directiveCounter = 0;
      /** Global quick-search dialog request raised by the configurable shortcut. */
      const quickSearch = createStore(null);
      let quickSearchCounter = 0;
      /** Latest shortcut binding reported by the Host; the DOM listener reads this. */
      const shortcutState = { value: null };
      /** Latest highlight color reported by the Host; null means follow theme. */
      const highlightState = { value: null };
      const highlightStore = createStore(null);
      const historyStore = createStore([]);
      /** Status snapshot shared with the settings section. */
      const settingsStatus = createStore(null);

      const rpc = (method, payload) => {
        if (!connection || !connection.rpc) return Promise.reject(new Error('Local connection is unavailable'));
        return connection.rpc.call('/history-search', method, payload || {}, new AbortController().signal);
      };

      const refreshStatus = async () => {
        try {
          const response = await rpc('status');
          if (!response.ok) throw new Error((response.error && response.error.message) || String(response.error));
          shortcutState.value = response.value.shortcut;
          highlightState.value = response.value.highlightColor === undefined ? null : response.value.highlightColor;
          highlightStore.set(highlightState.value);
          historyStore.set(Array.isArray(response.value.history) ? response.value.history : []);
          settingsStatus.set(response.value);
          return response.value;
        } catch (error) {
          settingsStatus.set({ error: (error && error.message) || String(error) });
          return null;
        }
      };
      void refreshStatus();

      /** Active keyword highlight owned by the conversation search bar. */
      const highlighter = createHighlighter();
      ctx.effect(() => () => { highlighter.dispose(); }, 'history-search: highlight cleanup');

      function useLocaleTick() {
        const [, setTick] = useState(0);
        useEffect(() => ctx.locale.subscribe(() => setTick(n => n + 1)), []);
      }

      function useSessionList() {
        const source = ctx.sessions && ctx.sessions.list;
        const [snapshot, setSnapshot] = useState(() => source ? source.getSnapshot() : { byId: {} });
        useEffect(() => {
          if (!source) return undefined;
          setSnapshot(source.getSnapshot());
          return source.subscribe(() => setSnapshot(source.getSnapshot()));
        }, [source]);
        return snapshot;
      }

      function useStoreValue(store) {
        const [value, setValue] = useState(() => store.get());
        useEffect(() => store.subscribe(() => setValue(store.get())), [store]);
        return value;
      }

      function SearchGlyph({ size }) {
        const edge = size || 16;
        return h('svg', {
          width: edge, height: edge, viewBox: '0 0 24 24', fill: 'none',
          'aria-hidden': true, style: { display: 'block' },
        }, h('g', {
          stroke: 'currentColor', strokeWidth: 2,
          strokeLinecap: 'round', strokeLinejoin: 'round',
        },
          h('circle', { cx: 10.5, cy: 10.5, r: 6.5 }),
          h('path', { d: 'M15.5 15.5L20.5 20.5' })
        ));
      }

      function SidebarIcon({ size }) {
        return h(SearchGlyph, { size: size || 20 });
      }

      function HistoryPanel() {
        useLocaleTick();
        const list = useSessionList();
        const history = useStoreValue(historyStore);
        const inputRef = useRef(null);
        const [query, setQueryState] = useState(() => remembered.query);
        const setQuery = useCallback((next) => {
          remembered.query = next;
          setQueryState(next);
        }, []);
        const [result, setResult] = useState({
          phase: 'idle', items: [], hasMore: false, error: null, query: '',
        });

        useEffect(() => {
          if (inputRef.current) inputRef.current.focus();
        }, []);

        useEffect(() => {
          const normalized = sanitizeQuery(query).trim();
          if (!normalized) {
            setResult({ phase: 'idle', items: [], hasMore: false, error: null, query: '' });
            return undefined;
          }
          const controller = new AbortController();
          setResult({ phase: 'loading', items: [], hasMore: false, error: null, query: normalized });
          const timer = window.setTimeout(() => {
            if (!connection || !connection.rpc) {
              setResult({
                phase: 'error', items: [], hasMore: false,
                error: 'Local connection is unavailable', query: normalized,
              });
              return;
            }
            connection.rpc.call('/history-search', 'search', { query: normalized }, controller.signal).then((response) => {
              if (controller.signal.aborted) return;
              if (!response.ok) {
                setResult({
                  phase: 'error', items: [], hasMore: false,
                  error: (response.error && response.error.message) || String(response.error || 'unknown'),
                  query: normalized,
                });
                return;
              }
              const value = response.value || {};
              setResult({
                phase: 'ready',
                items: Array.isArray(value.items) ? value.items : [],
                hasMore: value.hasMore === true,
                error: null,
                query: normalized,
              });
              void refreshStatus();
            }).catch((error) => {
              if (controller.signal.aborted) return;
              setResult({
                phase: 'error', items: [], hasMore: false,
                error: (error && error.message) || String(error),
                query: normalized,
              });
            });
          }, DEBOUNCE_MS);
          return () => {
            window.clearTimeout(timer);
            controller.abort();
          };
        }, [query]);

        const onClear = useCallback(() => setQuery(''), [setQuery]);
        const onOpenHit = useCallback((hit) => {
          directives.set({
            id: ++directiveCounter,
            sessionId: hit.sessionId,
            seq: hit.seq,
            query: result.query,
          });
          try {
            ctx.uiWorkspace.openSession(hit.sessionId);
          } catch (error) {
            directives.set(null);
          }
        }, [result.query]);

        const byId = list.byId || {};
        const isLoading = result.phase === 'loading';

        return h('div', { style: css.root },
          h('style', null, panelCss),
          h('div', { style: css.header },
            h('h1', { style: css.title }, t('title')),
            h('p', { style: css.subtitle }, t('subtitle'))
          ),
          h('div', { style: css.controls },
            h('div', { style: css.searchBox },
              h('input', {
                type: 'text',
                role: 'searchbox',
                enterKeyHint: 'search',
                autoComplete: 'off',
                spellCheck: false,
                ref: inputRef,
                className: 'dsh-hs-input',
                value: query,
                onChange: e => setQuery(sanitizeQuery(e.target.value)),
                onKeyDown: e => { if (e.key === 'Escape' && query) { e.preventDefault(); setQuery(''); } },
                placeholder: t('placeholder'),
                'aria-label': t('placeholder'),
                style: css.input,
                onFocus: e => { e.currentTarget.style.borderColor = 'var(--dsw-alias-brand-primary)'; },
                onBlur: e => { e.currentTarget.style.borderColor = 'var(--dsw-alias-border-l2)'; },
              }),
              query ? h('button', {
                type: 'button', className: 'dsh-hs-clear', style: css.clear, title: t('clear'),
                'aria-label': t('clear'), onClick: onClear,
              }, '×') : null
            ),
            isLoading ? h('div', { style: css.progress, role: 'progressbar', 'aria-label': t('searching') },
              h('div', { style: css.progressBar })
            ) : null
          ),
          h('div', { style: css.body },
            h('div', { style: css.inner },
              result.phase === 'idle' ? h('div', { style: css.empty }, t('hint')) : null,
              result.phase === 'idle' && history.length > 0
                ? h('div', { style: css.list }, ...history.map(item => h('button', {
                  type: 'button', key: `${item.query}:${item.time}`,
                  className: 'dsh-hs-item', style: css.item,
                  title: item.query,
                  onClick: () => setQuery(item.query),
                },
                  h('div', { style: css.itemHead },
                    h('span', { style: css.itemTitle }, item.query),
                    h('span', { style: css.itemTime }, relativeTime(item.time, t))
                  )
                ))) : null,
              isLoading ? h('div', { style: css.empty }, t('searching')) : null,
              result.phase === 'error' ? h('div', { style: css.error }, t('error', { message: result.error })) : null,
              result.phase === 'ready' ? [
                h('div', { key: 'meta', style: css.metaRow },
                  h('span', { role: 'status', 'aria-live': 'polite' }, t('results', { count: result.items.length }))
                ),
                result.items.length === 0
                  ? h('div', { key: 'empty', style: css.empty }, t('empty', { query: result.query }))
                  : h('div', { key: 'list', style: css.list }, result.items.map((item) => {
                    const summary = byId[item.sessionId];
                    const title = (summary && (summary.title || summary.displayTitle)) || t('untitled');
                    return h('button', {
                      type: 'button',
                      key: item.sessionId,
                      className: 'dsh-hs-item',
                      style: css.item,
                      title: t('open'),
                      onClick: () => onOpenHit(item),
                    },
                      h('div', { style: css.itemHead },
                        h('span', { style: css.itemTitle }, title),
                        summary && summary.updatedAt
                          ? h('span', { style: css.itemTime }, relativeTime(summary.updatedAt, t))
                          : null
                      ),
                      h('p', { style: css.snippet }, highlight(item.snippet, result.query))
                    );
                  })),
                result.hasMore ? h('div', { key: 'more', style: css.notice }, t('more')) : null,
              ] : null
            )
          )
        );
      }

      /** Conversation-scoped search bar with prev/next navigation and in-message highlighting. */
      function ConversationSearch(props) {
        useLocaleTick();
        const safeProps = props || {};
        const sessionId = safeProps.sessionId;
        const useChatHook = typeof safeProps.useChat === 'function' ? safeProps.useChat : useNoopChat;
        const directive = useStoreValue(directives);
        const [open, setOpen] = useState(false);
        const [query, setQueryState] = useState('');
        const [seed, setSeed] = useState(0);
        const [result, setResult] = useState({ phase: 'idle', hits: [], total: 0, error: null });
        const [activeSeq, setActiveSeq] = useState(null);
        const inputRef = useRef(null);
        const consumedRef = useRef(0);
        const pendingSeqRef = useRef(null);
        const requestSeqRef = useRef(0);
        const loadTriedRef = useRef(new Set());

        // Reset local state when the slot switches sessions (usually it remounts instead).
        useEffect(() => {
          setOpen(false);
          setQueryState('');
          setResult({ phase: 'idle', hits: [], total: 0, error: null });
          setActiveSeq(null);
          pendingSeqRef.current = null;
          loadTriedRef.current = new Set();
        }, [sessionId]);

        // Consume a sidebar "jump to hit" request addressed to this session.
        useEffect(() => {
          if (!directive || directive.sessionId !== sessionId) return;
          if (consumedRef.current === directive.id) return;
          consumedRef.current = directive.id;
          pendingSeqRef.current = directive.seq;
          loadTriedRef.current = new Set();
          setOpen(true);
          setQueryState(sanitizeQuery(directive.query));
          setSeed(n => n + 1);
          directives.set(null);
        }, [directive, sessionId]);

        useEffect(() => {
          if (open && inputRef.current) inputRef.current.focus();
        }, [open]);

        useEffect(() => {
          if (!open) {
            setResult({ phase: 'idle', hits: [], total: 0, error: null });
            setActiveSeq(null);
            return undefined;
          }
          const normalized = sanitizeQuery(query).trim();
          if (!normalized) {
            setResult({ phase: 'idle', hits: [], total: 0, error: null });
            setActiveSeq(null);
            pendingSeqRef.current = null;
            return undefined;
          }
          const controller = new AbortController();
          const requestId = ++requestSeqRef.current;
          loadTriedRef.current = new Set();
          setResult({ phase: 'loading', hits: [], total: 0, error: null });
          const timer = window.setTimeout(() => {
            if (!connection || !connection.rpc) {
              setResult({ phase: 'error', hits: [], total: 0, error: 'Local connection is unavailable' });
              return;
            }
            connection.rpc.call('/history-search', 'search', { query: normalized, sessionId }, controller.signal).then((response) => {
              if (controller.signal.aborted || requestId !== requestSeqRef.current) return;
              if (!response.ok) {
                setResult({ phase: 'error', hits: [], total: 0, error: (response.error && response.error.message) || String(response.error || 'unknown') });
                return;
              }
              const value = response.value || {};
              const items = Array.isArray(value.items) ? value.items : [];
              const total = typeof value.total === 'number' ? value.total : items.length;
              setResult({ phase: 'ready', hits: items, total, error: null });
              void refreshStatus();
              const preferred = pendingSeqRef.current;
              pendingSeqRef.current = null;
              if (items.length === 0) {
                setActiveSeq(null);
              } else {
                let selected = null;
                if (preferred !== null && preferred !== undefined) {
                  if (items.some(item => item.seq === preferred)) selected = preferred;
                  else {
                    for (const item of items) {
                      if (item.seq <= preferred) selected = item.seq;
                    }
                  }
                }
                setActiveSeq(selected !== null ? selected : items[items.length - 1].seq);
              }
            }).catch((error) => {
              if (controller.signal.aborted || requestId !== requestSeqRef.current) return;
              setResult({ phase: 'error', hits: [], total: 0, error: (error && error.message) || String(error) });
            });
          }, CONV_DEBOUNCE_MS);
          return () => {
            window.clearTimeout(timer);
            controller.abort();
          };
        }, [open, query, sessionId, seed]);

        const hits = result.hits;
        const normalizedQuery = sanitizeQuery(query).trim();
        const wantsChat = open && result.phase === 'ready' && hits.length > 0 && normalizedQuery !== '';

        // Subscribe to the chat snapshot only while a search is active (null is a stable sentinel).
        const chat = useChatHook(snapshot => (wantsChat ? snapshot : null));

        const keyBySeq = useMemo(() => {
          const map = new Map();
          if (!wantsChat || !chat || !chat.nodes) return map;
          const seqs = new Set(hits.map(item => item.seq));
          let nodes = [];
          try { nodes = chat.nodes.values(); } catch (error) { nodes = []; }
          for (const node of nodes) {
            const data = node && node.data;
            let matched;
            if (data && typeof data === 'object') {
              if (typeof data.seq === 'number' && seqs.has(data.seq)) matched = data.seq;
              else if (data.finalNode && typeof data.finalNode.seq === 'number' && seqs.has(data.finalNode.seq)) matched = data.finalNode.seq;
            }
            if (matched !== undefined && !map.has(matched)) map.set(matched, node.key);
          }
          for (const node of nodes) {
            if (!node || typeof node.anchorSeq !== 'number' || !seqs.has(node.anchorSeq)) continue;
            if (!map.has(node.anchorSeq)) map.set(node.anchorSeq, node.key);
          }
          return map;
        }, [chat, wantsChat, hits]);

        const keySignature = useMemo(() => {
          const parts = [];
          for (const [seq, key] of keyBySeq) parts.push(`${seq}:${key}`);
          return parts.join('|');
        }, [keyBySeq]);
        const keyBySeqRef = useRef(keyBySeq);
        keyBySeqRef.current = keyBySeq;

        // Register keyword ranges with the highlight controller.
        useEffect(() => {
          if (!wantsChat) {
            highlighter.setHighlight(null);
            return undefined;
          }
          const entries = [];
          for (const [seq, key] of keyBySeqRef.current) entries.push({ key, current: seq === activeSeq });
          if (entries.length === 0) {
            highlighter.setHighlight(null);
            return undefined;
          }
          highlighter.setHighlight({ query: normalizedQuery, entries });
          return () => { highlighter.setHighlight(null); };
        }, [wantsChat, normalizedQuery, activeSeq, keySignature]);

        const activeKey = activeSeq === null || activeSeq === undefined ? undefined : keyBySeq.get(activeSeq);

        // Reveal folded rows, load older history if needed, and scroll the active hit into view.
        useEffect(() => {
          if (!open || !wantsChat) return undefined;
          if (activeSeq === null || activeSeq === undefined) return undefined;
          if (!activeKey) {
            if (!loadTriedRef.current.has(activeSeq)) {
              loadTriedRef.current.add(activeSeq);
              try {
                const binding = ctx.sessions.binding(sessionId);
                const session = binding && binding.session;
                if (session && typeof session.loadThrough === 'function') {
                  Promise.resolve(session.loadThrough(activeSeq)).catch(() => {});
                }
              } catch (error) { /* session no longer retained */ }
            }
            return undefined;
          }
          let cancelled = false;
          let attempts = 0;
          let timer = 0;
          const tick = () => {
            if (cancelled) return;
            const element = highlighter.findNodeElement(activeKey);
            if (element) {
              highlighter.revealHidden(element);
              timer = window.setTimeout(() => {
                if (!cancelled) highlighter.scrollToKey(activeKey);
              }, 90);
              return;
            }
            attempts++;
            if (attempts < 14) {
              timer = window.setTimeout(tick, 120);
            } else {
              scrollToVisibleMatch(1, normalizedQuery);
            }
          };
          tick();
          return () => {
            cancelled = true;
            window.clearTimeout(timer);
          };
        }, [open, wantsChat, activeSeq, activeKey, sessionId]);

        const closeSearch = useCallback(() => {
          setOpen(false);
          setQueryState('');
          setResult({ phase: 'idle', hits: [], total: 0, error: null });
          setActiveSeq(null);
          pendingSeqRef.current = null;
        }, []);

        const move = (delta) => {
          if (hits.length === 0) return;
          let index = hits.findIndex(item => item.seq === activeSeq);
          if (index < 0) index = hits.length - 1;
          const nextIndex = (index + delta + hits.length) % hits.length;
          setActiveSeq(hits[nextIndex].seq);
          pendingSeqRef.current = null;
          // Chat rows are virtualized; scroll to a mounted text occurrence,
          // then let the existing key-based scroller refine when the node appears.
          scrollToVisibleMatch(delta, normalizedQuery);
        };

        if (!open) {
          return h('button', {
            type: 'button',
            className: 'dsh-hs-header-btn',
            style: css.headerButton,
            title: t('conv.open'),
            'aria-label': t('conv.open'),
            onClick: () => setOpen(true),
          }, h(SearchGlyph, { size: 16 }));
        }

        const activeIndex = hits.findIndex(item => item.seq === activeSeq);
        const shownIndex = activeIndex >= 0 ? activeIndex : hits.length - 1;
        const hasHits = result.phase === 'ready' && hits.length > 0;
        let countText = '';
        if (result.phase === 'loading') countText = t('searching');
        else if (result.phase === 'error') countText = t('conv.failed');
        else if (result.phase === 'ready') {
          if (hits.length > 0) countText = `${shownIndex + 1} / ${result.total}`;
          else if (normalizedQuery !== '') countText = t('conv.none');
        }
        const countStyle = result.phase === 'error' ? { ...css.convCount, ...css.convCountError } : css.convCount;

        return h(React.Fragment, null,
          h('style', null, panelCss),
          h('div', { className: 'dsh-hs-searchbar', style: css.searchBar, role: 'search' },
            h('input', {
              ref: inputRef,
              className: 'dsh-hs-conv-input',
              type: 'text',
              role: 'searchbox',
              enterKeyHint: 'search',
              autoComplete: 'off',
              spellCheck: false,
              value: query,
              placeholder: t('conv.placeholder'),
              'aria-label': t('conv.placeholder'),
              style: css.convInput,
              onChange: e => {
                pendingSeqRef.current = null;
                setQueryState(sanitizeQuery(e.target.value));
              },
              onKeyDown: e => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  move(e.shiftKey ? -1 : 1);
                } else if (e.key === 'ArrowDown') {
                  e.preventDefault();
                  move(1);
                } else if (e.key === 'ArrowUp') {
                  e.preventDefault();
                  move(-1);
                } else if (e.key === 'Escape') {
                  e.preventDefault();
                  closeSearch();
                }
              },
            }),
            countText ? h('span', {
              style: countStyle,
              role: 'status',
              'aria-live': 'polite',
              title: result.phase === 'error' ? result.error || '' : undefined,
            }, countText) : null,
            h('button', {
              type: 'button', className: 'dsh-hs-nav',
              style: hasHits ? css.navButton : { ...css.navButton, ...css.navButtonDisabled },
              disabled: !hasHits, title: t('conv.prev'), 'aria-label': t('conv.prev'),
              onClick: () => move(-1),
            }, '↑'),
            h('button', {
              type: 'button', className: 'dsh-hs-nav',
              style: hasHits ? css.navButton : { ...css.navButton, ...css.navButtonDisabled },
              disabled: !hasHits, title: t('conv.next'), 'aria-label': t('conv.next'),
              onClick: () => move(1),
            }, '↓'),
            h('button', {
              type: 'button', className: 'dsh-hs-nav',
              style: css.navButton, title: t('conv.close'), 'aria-label': t('conv.close'),
              onClick: closeSearch,
            }, '×')
          )
        );
      }

      /** Settings page: configurable shortcut plus derived-index facts. */
      function SettingsSection() {
        useLocaleTick();
        const status = useStoreValue(settingsStatus);
        const history = useStoreValue(historyStore);
        const [recording, setRecording] = useState(false);
        const [message, setMessage] = useState(null);
        const [error, setError] = useState(null);
        const [busy, setBusy] = useState(false);
        const [indexDirInput, setIndexDirInput] = useState('');

        useEffect(() => { void refreshStatus(); }, []);

        useEffect(() => {
          if (status && Object.prototype.hasOwnProperty.call(status, 'indexDir')) {
            setIndexDirInput(status.indexDir || '');
          }
        }, [status && status.indexDir]);

        useEffect(() => {
          if (!recording) return undefined;
          const onKeyDown = (event) => {
            event.preventDefault();
            event.stopPropagation();
            if (event.code === 'Escape') {
              setRecording(false);
              return;
            }
            const modifiers = ['Control', 'Alt', 'Shift', 'Meta'];
            if (modifiers.includes(event.key) || event.code.startsWith('Shift') || event.code.startsWith('Control') || event.code.startsWith('Alt') || event.code.startsWith('Meta')) return;
            if (!event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey) return;
            const next = {
              code: event.code,
              ctrl: event.ctrlKey,
              meta: event.metaKey,
              alt: event.altKey,
              shift: event.shiftKey,
            };
            setRecording(false);
            setBusy(true);
            setError(null);
            rpc('setShortcut', { shortcut: next }).then((response) => {
              if (!response.ok) throw new Error((response.error && response.error.message) || String(response.error));
              shortcutState.value = response.value;
              setMessage(t('settings.shortcut.saved'));
              return refreshStatus();
            }).catch((cause) => {
              setError((cause && cause.message) || String(cause));
            }).finally(() => setBusy(false));
          };
          window.addEventListener('keydown', onKeyDown, true);
          return () => window.removeEventListener('keydown', onKeyDown, true);
        }, [recording]);

        const resetShortcut = () => {
          const mac = /darwin|mac|iphone|ipad/iu.test(typeof navigator !== 'undefined' ? navigator.platform : '');
          const next = { code: 'KeyF', meta: mac, ctrl: !mac, alt: false, shift: false };
          setBusy(true);
          rpc('setShortcut', { shortcut: next }).then((response) => {
            if (!response.ok) throw new Error((response.error && response.error.message) || String(response.error));
            shortcutState.value = response.value;
            setMessage(t('settings.shortcut.saved'));
            return refreshStatus();
          }).catch((cause) => setError((cause && cause.message) || String(cause)))
            .finally(() => setBusy(false));
        };

        const rebuild = () => {
          setBusy(true);
          setError(null);
          rpc('resetIndex').then((response) => {
            if (!response.ok) throw new Error((response.error && response.error.message) || String(response.error));
            return refreshStatus();
          }).catch((cause) => setError((cause && cause.message) || String(cause)))
            .finally(() => setBusy(false));
        };

        const setHighlightColor = (color) => {
          setBusy(true);
          setError(null);
          rpc('setHighlightColor', { color }).then((response) => {
            if (!response.ok) throw new Error((response.error && response.error.message) || String(response.error));
            highlightState.value = response.value;
            highlightStore.set(response.value);
            setMessage(t('settings.shortcut.saved'));
            return refreshStatus();
          }).catch((cause) => setError((cause && cause.message) || String(cause)))
            .finally(() => setBusy(false));
        };

        const clearSearchHistory = () => {
          setBusy(true);
          setError(null);
          rpc('clearHistory').then((response) => {
            if (!response.ok) throw new Error((response.error && response.error.message) || String(response.error));
            historyStore.set([]);
            setMessage(t('settings.shortcut.saved'));
            return refreshStatus();
          }).catch((cause) => setError((cause && cause.message) || String(cause)))
            .finally(() => setBusy(false));
        };

        const applyIndexDir = (dir) => {
          setBusy(true);
          setError(null);
          rpc('setIndexDir', { dir }).then((response) => {
            if (!response.ok) throw new Error((response.error && response.error.message) || String(response.error));
            setMessage(t('settings.indexDir.applied'));
            setIndexDirInput(response.value.dir || '');
            return refreshStatus();
          }).catch((cause) => setError((cause && cause.message) || String(cause)))
            .finally(() => setBusy(false));
        };

        const index = status && status.index;
        const shortcut = status && status.shortcut;
        const color = status && Object.prototype.hasOwnProperty.call(status, 'highlightColor') ? status.highlightColor : null;
        const sizeText = index && typeof index.sizeBytes === 'number'
          ? index.sizeBytes < 1024 ? `${index.sizeBytes} B`
            : index.sizeBytes < 1024 * 1024 ? `${Math.round(index.sizeBytes / 1024)} KB`
              : `${(index.sizeBytes / (1024 * 1024)).toFixed(1)} MB`
          : '—';

        return h('div', { style: css.settingsRoot },
          h('style', null, panelCss),
          h('div', { style: css.settingsSection },
            h('h2', { style: css.settingsHeading }, t('settings.shortcut.title')),
            h('p', { style: css.settingsText }, t('settings.shortcut.hint')),
            h('div', { style: css.settingsRow },
              h('span', { style: css.settingsKey }, t('settings.shortcut.current')),
              h('span', { style: css.settingsValue }, recording ? t('settings.shortcut.recording') : (formatShortcut(shortcut) || t('settings.none')))
            ),
            h('div', { style: css.settingsActions },
              h('button', {
                type: 'button', className: 'dsh-hs-settings-btn', style: css.settingsButton,
                disabled: busy, onClick: () => setRecording(v => !v),
              }, recording ? t('settings.shortcut.cancel') : t('settings.shortcut.record')),
              h('button', {
                type: 'button', className: 'dsh-hs-settings-btn', style: css.settingsButton,
                disabled: busy, onClick: resetShortcut,
              }, t('settings.shortcut.reset'))
            ),
            message ? h('div', { style: css.settingsNotice, role: 'status' }, message) : null,
            error ? h('div', { style: css.settingsError, role: 'alert' }, error) : null
          ),
          h('div', { style: css.settingsSection },
            h('h2', { style: css.settingsHeading }, t('settings.highlight.title')),
            h('p', { style: css.settingsText }, t('settings.highlight.hint')),
            h('div', { style: css.settingsRow },
              h('span', { style: css.settingsKey }, t('settings.highlight.custom')),
              h('input', {
                type: 'color',
                className: 'dsh-hs-settings-input',
                style: { ...css.settingsInput, width: 64, padding: 2, textAlign: 'center' },
                'aria-label': t('settings.highlight.custom'),
                value: color || '#4E6FA8',
                disabled: busy,
                onChange: event => setHighlightColor(event.target.value),
              })
            ),
            h('div', { style: css.settingsActions },
              h('button', {
                type: 'button', className: 'dsh-hs-settings-btn', style: css.settingsButton,
                disabled: busy || !color, onClick: () => setHighlightColor(null),
              }, t('settings.highlight.reset'))
            )
          ),
          h('div', { style: css.settingsSection },
            h('h2', { style: css.settingsHeading }, t('settings.history.title')),
            h('p', { style: css.settingsText }, t('settings.history.count', { count: history.length })),
            h('div', { style: css.settingsActions },
              h('button', {
                type: 'button', className: 'dsh-hs-settings-btn', style: css.settingsButton,
                disabled: busy || history.length === 0, onClick: clearSearchHistory,
              }, t('settings.history.clear'))
            )
          ),
          h('div', { style: css.settingsSection },
            h('h2', { style: css.settingsHeading }, t('settings.indexDir.title')),
            h('p', { style: css.settingsText }, t('settings.indexDir.hint')),
            h('div', { style: css.settingsRow },
              h('span', { style: css.settingsKey }, t('settings.indexDir.current')),
              h('span', { style: css.settingsValue }, status && status.indexDir ? status.indexDir : (status && status.defaultIndexDir ? status.defaultIndexDir : '—'))
            ),
            h('input', {
              type: 'text',
              className: 'dsh-hs-settings-input',
              style: { ...css.settingsInput, width: '100%', boxSizing: 'border-box', marginTop: 8, textAlign: 'left' },
              value: indexDirInput,
              placeholder: t('settings.indexDir.placeholder'),
              'aria-label': t('settings.indexDir.title'),
              onChange: event => setIndexDirInput(event.target.value),
              onKeyDown: event => { if (event.key === 'Enter') applyIndexDir(indexDirInput); },
              disabled: busy,
            }),
            h('div', { style: css.settingsActions },
              h('button', {
                type: 'button', className: 'dsh-hs-settings-btn', style: css.settingsButton,
                disabled: busy, onClick: () => applyIndexDir(indexDirInput),
              }, t('settings.indexDir.apply')),
              h('button', {
                type: 'button', className: 'dsh-hs-settings-btn', style: css.settingsButton,
                disabled: busy, onClick: () => applyIndexDir(null),
              }, t('settings.indexDir.reset'))
            )
          ),
          h('div', { style: css.settingsSection },
            h('h2', { style: css.settingsHeading }, t('settings.index.title')),
            h('div', { style: css.settingsRow },
              h('span', { style: css.settingsKey }, t('settings.index.path')),
              h('span', { style: css.settingsValue }, index && index.path ? index.path : '—')
            ),
            h('div', { style: css.settingsRow },
              h('span', { style: css.settingsKey }, t('settings.index.size')),
              h('span', { style: css.settingsValue }, sizeText)
            ),
            h('div', { style: css.settingsRow },
              h('span', { style: css.settingsKey }, t('settings.index.sessions')),
              h('span', { style: css.settingsValue }, index ? String(index.sessions) : '—')
            ),
            h('div', { style: css.settingsRow },
              h('span', { style: css.settingsKey }, t('settings.index.messages')),
              h('span', { style: css.settingsValue }, index ? String(index.docs) : '—')
            ),
            h('p', { style: css.settingsText }, t('settings.index.help')),
            h('button', {
              type: 'button', className: 'dsh-hs-settings-btn', style: css.settingsButton,
              disabled: busy, onClick: rebuild,
            }, busy ? t('settings.index.rebuilding') : t('settings.index.rebuild'))
          )
        );
      }

      /** Frame-wide style carrier so highlight CSS updates without touching conversation markup. */
      function HighlightStyles() {
        const color = useStoreValue(highlightStore);
        return h('style', null, highlightCss(color));
      }

      /** Frame-wide quick-search dialog opened by the configurable shortcut. */
      function QuickSearchOverlay() {
        useLocaleTick();
        const request = useStoreValue(quickSearch);
        const history = useStoreValue(historyStore);
        const list = useSessionList();
        const [query, setQuery] = useState('');
        const [result, setResult] = useState({ phase: 'idle', items: [], hasMore: false, error: null });
        const [activeIndex, setActiveIndex] = useState(0);
        const inputRef = useRef(null);
        const seenRef = useRef(0);

        useEffect(() => {
          if (!request) return;
          if (seenRef.current === request.id) return;
          seenRef.current = request.id;
          setQuery('');
          setResult({ phase: 'idle', items: [], hasMore: false, error: null });
          setActiveIndex(0);
        }, [request]);

        useEffect(() => {
          if (request && inputRef.current) inputRef.current.focus();
        }, [request]);

        useEffect(() => {
          if (!request) return undefined;
          const normalized = sanitizeQuery(query).trim();
          if (!normalized) {
            setResult({ phase: 'idle', items: [], hasMore: false, error: null });
            setActiveIndex(0);
            return undefined;
          }
          const controller = new AbortController();
          setResult({ phase: 'loading', items: [], hasMore: false, error: null });
          const timer = window.setTimeout(() => {
            rpc('search', { query: normalized }).then((response) => {
              if (controller.signal.aborted) return;
              if (!response.ok) {
                setResult({
                  phase: 'error', items: [], hasMore: false,
                  error: (response.error && response.error.message) || String(response.error),
                });
                return;
              }
              const value = response.value || {};
              const items = Array.isArray(value.items) ? value.items : [];
              setResult({
                phase: 'ready', items,
                hasMore: value.hasMore === true || value.truncated === true,
                error: null,
              });
              void refreshStatus();
              setActiveIndex(items.length > 0 ? items.length - 1 : 0);
            }).catch((error) => {
              if (controller.signal.aborted) return;
              setResult({
                phase: 'error', items: [], hasMore: false,
                error: (error && error.message) || String(error),
              });
            });
          }, 250);
          return () => {
            window.clearTimeout(timer);
            controller.abort();
          };
        }, [request, query]);

        if (!request) return null;

        const close = () => quickSearch.set(null);
        const items = result.items;
        const normalized = sanitizeQuery(query).trim();
        const byId = list.byId || {};

        const openHit = (hit) => {
          if (!hit) return;
          directives.set({
            id: ++directiveCounter,
            sessionId: hit.sessionId,
            seq: hit.seq,
            query: normalized,
          });
          try { ctx.uiWorkspace.openSession(hit.sessionId); } catch (error) { /* keep dialog */ }
          close();
        };

        const onKeyDown = (event) => {
          if (event.key === 'Escape') {
            event.preventDefault();
            close();
          } else if (event.key === 'ArrowDown') {
            event.preventDefault();
            if (items.length === 0) return;
            setActiveIndex(index => (index + 1) % items.length);
          } else if (event.key === 'ArrowUp') {
            event.preventDefault();
            if (items.length === 0) return;
            setActiveIndex(index => (index - 1 + items.length) % items.length);
          } else if (event.key === 'Enter') {
            event.preventDefault();
            openHit(items[activeIndex]);
          }
        };

        return h('div', {
          style: css.overlayBackdrop,
          role: 'presentation',
          onMouseDown: event => { if (event.target === event.currentTarget) close(); },
        },
          h('style', null, panelCss),
          h('div', {
            style: css.overlayDialog,
            role: 'dialog',
            'aria-modal': 'true',
            'aria-label': t('quick.placeholder'),
            onKeyDown,
          },
            h('div', { style: css.overlayHead },
              h(SearchGlyph, { size: 16 }),
              h('input', {
                ref: inputRef,
                className: 'dsh-hs-quick-input',
                type: 'text',
                role: 'searchbox',
                enterKeyHint: 'search',
                autoComplete: 'off',
                spellCheck: false,
                value: query,
                placeholder: t('quick.placeholder'),
                'aria-label': t('quick.placeholder'),
                style: css.overlayInput,
                onChange: event => setQuery(sanitizeQuery(event.target.value)),
              }),
            ),
            h('div', { style: css.overlayBody },
              result.phase === 'idle' && history.length === 0
                ? h('div', { style: css.empty }, t('hint')) : null,
              result.phase === 'idle' && history.length > 0
                ? h(React.Fragment, null,
                  h('div', { style: css.overlayMeta }, t('quick.recent')),
                  ...history.map(item => h('button', {
                    type: 'button', key: `${item.query}:${item.time}`,
                    className: 'dsh-hs-quick-row', style: css.overlayRow,
                    onClick: () => setQuery(item.query),
                  },
                    h('span', { style: css.itemTitle }, item.query)
                  ))
                ) : null,
              result.phase === 'loading' ? h('div', { style: css.empty }, t('searching')) : null,
              result.phase === 'error' ? h('div', { style: css.error }, t('error', { message: result.error })) : null,
              result.phase === 'ready' && items.length === 0
                ? h('div', { style: css.empty }, t('empty', { query: normalized })) : null,
              result.phase === 'ready' && items.length > 0
                ? h('div', { style: css.list }, items.map((item, index) => {
                  const summary = byId[item.sessionId];
                  const title = (summary && (summary.title || summary.displayTitle)) || t('untitled');
                  return h('button', {
                    type: 'button',
                    key: `${item.sessionId}:${item.seq}`,
                    className: 'dsh-hs-quick-row',
                    style: index === activeIndex
                      ? { ...css.overlayRow, ...css.overlayRowActive }
                      : css.overlayRow,
                    onMouseEnter: () => setActiveIndex(index),
                    onClick: () => openHit(item),
                  },
                    h('div', { style: css.itemHead },
                      h('span', { style: css.itemTitle }, title),
                      item.seq !== undefined ? h('span', { style: css.itemTime }, `#${item.seq}`) : null
                    ),
                    h('p', { style: css.snippet }, highlight(item.snippet, normalized))
                  );
                })) : null
            ),
            h('div', { style: css.overlayMeta },
              result.phase === 'ready' && items.length > 0
                ? `${t('results', { count: result.total || items.length })} · ${t('quick.hint')}`
                : t('quick.hint')
            )
          )
        );
      }

      /**
       * The configurable shortcut opens the global quick-search dialog.
       * The built-in shortcut registry already reserves Cmd+F for its own
       * commands, so this plugin handles the key itself at the window level.
       */
      ctx.effect(() => {
        const onKeyDown = (event) => {
          if (event.defaultPrevented || event.repeat || event.isComposing) return;
          const binding = shortcutState.value || {
            code: 'KeyF',
            meta: /darwin|mac|iphone|ipad/iu.test(typeof navigator !== 'undefined' ? navigator.platform : ''),
            ctrl: !/darwin|mac|iphone|ipad/iu.test(typeof navigator !== 'undefined' ? navigator.platform : ''),
            alt: false,
            shift: false,
          };
          if (!matchesShortcut(event, binding)) return;
          event.preventDefault();
          quickSearch.set({ id: ++quickSearchCounter });
        };
        window.addEventListener('keydown', onKeyDown, true);
        return () => window.removeEventListener('keydown', onKeyDown, true);
      }, 'history-search: Cmd/Ctrl+F shortcut');

      ctx.slots.inject('main', () => ctx.slots.register({
        name: 'main', key: PANEL_ID, locale: NS,
      }, HistoryPanel));

      ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
        name: 'sidebar.panellist', id: PANEL_ID, order: 15,
        label: () => t('title'), locale: NS,
      }, SidebarIcon));

      ctx.slots.inject('settings.section', () => ctx.slots.register({
        name: 'settings.section', id: PANEL_ID, order: 90,
        label: () => t('settings.nav'), locale: NS,
      }, SettingsSection));

      ctx.slots.inject('shell.overlay', () => ctx.slots.register({
        name: 'shell.overlay', id: PANEL_ID, order: 100, locale: NS,
      }, QuickSearchOverlay));

      ctx.slots.inject('shell.overlay', () => ctx.slots.register({
        name: 'shell.overlay', id: `${PANEL_ID}.highlight`, order: 101, locale: NS,
      }, HighlightStyles));

      ctx.slots.inject('conversation.session.header.utilities', () => ctx.slots.register({
        name: 'conversation.session.header.utilities', id: PANEL_ID, order: -5, locale: NS,
      }, ConversationSearch));
    }

    function useNoopChat() {
      return null;
    }

    return {
      name: 'dsh-history-search',
      inject: ['slots', 'locale', 'sessions', 'uiWorkspace', 'connection', 'layout'],
      apply,
    };
  },
});
