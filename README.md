# 历史对话搜索 (History search)

English | [中文](README.zh.md)

A DSH sidebar plugin for fast keyword search across historical conversations, with jump-to-hit highlighting and a current-conversation search bar.

**Website:** <https://justsosoG.github.io/dsh-history-search/> · **npm:** <https://www.npmjs.com/package/dsh-history-search>

## Install

The plugin works in **both Desktop and Web** profiles. `dsh.client.platform: "web"` means the Client half runs inside DSH's Web GUI shell — the same shell the Desktop app embeds — not that it is browser-only.

For the Desktop app (profile `desktop`):

```sh
npx @deepseek-ai/dsh plugin --profile desktop add dsh-history-search
```

For the Web app (profile `web`):

```sh
npx @deepseek-ai/dsh plugin --profile web add dsh-history-search
```

You can also install directly from GitHub source (replace `dsh-history-search` with `github:justsosoG/dsh-history-search` in the commands above).

Restart DeepSeek Harness, then click **History search / 历史对话搜索** in the left sidebar. Supports DSH `0.3.0-rc.4` (including `0.3.x`) and `0.4.0-rc.1` or newer `0.4.x`. The plugin has been installed and exercised in the Desktop `desktop` profile on DSH `0.3.0-rc.4` and `0.4.0-rc.1`.

## Usage

### Search all visible conversations

1. Click **History search / 历史对话搜索** in the left sidebar.
2. Enter a keyword. Results update after a short debounce.
3. A result shows the conversation title, its relative time, and the latest matching message snippet.
4. Click a result to open that conversation, scroll to the matched message, and highlight the keyword. Folded rows are expanded automatically, and older history is loaded through the target message when needed.

### Search inside the current conversation

- Click the magnifier icon in the conversation header (between the session panel toggle and the other utilities).
- An inline search bar opens; it searches **only the current session**.
- Matches throughout the visible conversation are highlighted, and the active hit is scrolled into the center.
- `Enter` or `↓` moves to the next match; `Shift+Enter` or `↑` moves to the previous; `Esc` or `×` closes the bar.
- Navigation scrolls to the next/previous visible occurrence in the conversation, then refines to the exact hit when its virtualized row is mounted.
- The conversation bar itself is opened with the header magnifier. The configurable shortcut below opens the centered quick-search dialog instead.

### Quick search dialog

- Press the configured shortcut (default `Cmd+F` / `Ctrl+F`) **anywhere** to open a centered quick-search dialog. It always searches all visible conversations; there is no scope switch.
- Type a keyword; matching messages appear with snippets. `↑` / `↓` move through results, `Enter` opens the selected hit, `Esc` or clicking the backdrop closes the dialog.
- Opening a result jumps to that message in the conversation and highlights the keyword, the same as clicking a sidebar result.
- Typing in the bar is separate from the sidebar's keyword, and the sidebar remembers its last keyword across panel visits.

## How it works

### Settings page

Open **Settings → History search** to:

- **Record a shortcut**: click **Record…**, press a combination (for example `Cmd+Shift+F` or `Ctrl+Alt+F`), and it is saved to `~/.dsh/cache/dsh-history-search/settings.json`. **Reset to default** restores `Cmd+F` on macOS / `Ctrl+F` elsewhere. The chosen combination is used immediately by the quick-search dialog.
- **Highlight color**: pick a custom hex color with the color picker; **Use theme color** restores the host accent. The choice applies immediately to every keyword highlight (sidebar snippets, quick-search results, and in-conversation highlights).
- **Index location**: enter an absolute path (or a path starting with `~`) and click **Apply** to move the derived index file there. **Use default** restores `~/.dsh/cache/dsh-history-search`. Settings and search history remain in the default location.
- **Inspect the index**: the page shows the cache file's absolute path, its size, and the number of indexed sessions and messages.
- **Rebuild the index**: deletes the derived cache and warms it again from local session logs. Safe to use at any time.
- **Search history**: shows how many recent searches are saved and offers **Clear history**.

### Search history

- Every successful search is recorded locally (keyword + time), deduplicated by keyword, capped at the 20 most recent entries.
- When the quick-search dialog or the sidebar panel has an empty input, recent searches are listed; click one to reuse the keyword.
- The settings page can clear the whole history.

- The sidebar panel and conversation bar call a package-private RPC channel (`/history-search`, method `search`) on this plugin's Host half; only owner peers are accepted. An optional `sessionId` scopes the request to one session.
- The Host half keeps a derived message index built from `sessionQuery`'s index-independent concrete reads (`listSessions` + `filterEvents`). It does **not** need the optional SQLite full-text index, so it works when that index is disabled (`openAt: "never"`), and it avoids reading every session log on each keystroke.
- At activation the index warms in the background from newest to oldest visible sessions. Committed live-session events update the index incrementally (`session/event`); any surface replacement marks that session stale and rebuilds it from its log on the next query.
- The derived index is persisted as a rebuildable cache at `$DSH_HOME/cache/dsh-history-search/index-v1.json` by default, or at the custom directory chosen in settings (`<dir>/index-v1.json`). On later starts the cache is reused when each session's persistence revision and event count still match. Deleting the cache file/directory is safe; it is recreated on the next warm-up.
- The configurable shortcut, highlight color, recent searches, and other settings live in `$DSH_HOME/cache/dsh-history-search/settings.json` (default `~/.dsh/cache/dsh-history-search/settings.json`). They are stored locally, not sent anywhere.
- Visibility matches the sidebar rule: sessions need a `cwd`; subagent sessions and side conversations are excluded from the global list. A scoped search accepts any listed session by id.
- Keyword ranges are registered with the browser's CSS Custom Highlight API and never mutate conversation markup. Folded matches are revealed through the Chat's own `beforematch` listener. Browsers without that API still open/scroll to the hit, without the inline color highlight.

## Behavior and limits

- Matching is literal, case-insensitive, and whitespace-flexible; regular expressions are not supported.
- Global search: at most 20 conversations, newest-created first, with a "more matches" hint when more exist.
- Conversation search: returns up to 200 matching messages — the newest ones when a very common keyword overflows the window — in ascending event-seq order, plus the total match count.
- Searchable text covers `user/message` and `assistant/message` content only: text blocks and assistant tool-call name/arguments contribute, reasoning blocks, tool results, titles, and other events do not.
- An unreadable or corrupt session is skipped for global search; a scoped search on that sole session reports an error instead.
- No network requests, credentials, or extra model calls are made by this plugin. Only a local derived cache file is written.

## Development

Run the Host-side unit tests (index building, incremental updates, cache reuse, scoping, RPC validation) with:

```sh
node --test test/search.test.mjs test/host.test.mjs
```

## About

这是我为 DeepSeek Harness 写的历史对话搜索插件：不用依赖可选的全文索引，按关键词快速找回以前聊过的内容，并直接跳到命中消息；快捷键弹窗、搜索历史、可配置高亮色和索引目录都是按自己日常使用习惯加的。欢迎试用和反馈。
