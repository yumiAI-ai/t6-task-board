import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
const repoRoot = path.resolve(import.meta.dirname, '..');
const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

const runnerHtml = `<!doctype html>
<meta charset="utf-8">
<title>RUNNING</title>
<pre id="result">waiting</pre>
<script>
  const result = document.getElementById('result');
  const finish = payload => {
    result.textContent = JSON.stringify(payload);
    document.title = 'TEST_COMPLETE';
  };
  const check = (condition, message) => {
    if (!condition) throw new Error(message);
  };
  const selectSubstring = (frame, editor, text) => {
    const walker = frame.contentDocument.createTreeWalker(editor, frame.contentWindow.NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      const start = node.nodeValue.indexOf(text);
      if (start < 0) continue;
      const range = frame.contentDocument.createRange();
      range.setStart(node, start);
      range.setEnd(node, start + text.length);
      const selection = frame.contentWindow.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      editor.dispatchEvent(new frame.contentWindow.MouseEvent('mouseup', { bubbles: true }));
      return;
    }
    throw new Error('找不到要选择的文字：' + text);
  };
  const placeCaretAtEnd = (frame, editor) => {
    editor.focus();
    const range = frame.contentDocument.createRange();
    range.selectNodeContents(editor);
    range.collapse(false);
    const selection = frame.contentWindow.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    editor.dispatchEvent(new frame.contentWindow.MouseEvent('mouseup', { bubbles: true }));
  };
  const openBoard = () => new Promise(resolve => {
    const frame = document.createElement('iframe');
    frame.src = '/index.html?test=' + Math.random();
    frame.onload = () => resolve(frame);
    document.body.append(frame);
  });

  (async () => {
    try {
      localStorage.clear();
      localStorage.setItem('t6-board-todo-text', 'A <b>literal</b>\\n第二行');
      const first = await openBoard();
      const doc = first.contentDocument;
      const todo = doc.getElementById('globalTodo');
      const done = doc.getElementById('globalDone');

      check(todo?.getAttribute('contenteditable') === 'true', '待办必须是富文本编辑区');
      check(done?.getAttribute('contenteditable') === 'true', '完结必须是富文本编辑区');
      check(doc.querySelectorAll('[contenteditable="true"]').length === 2, '只能有两个富文本编辑区');
      check(todo.textContent === 'A <b>literal</b>\\n第二行', '旧纯文本必须原样显示并保留换行');
      check(!todo.querySelector('b'), '旧纯文本中的标签不能被当作 HTML');
      check(doc.querySelectorAll('.week-label textarea, textarea.note').length > 0, '每周和每日记录框必须保持普通文本框');

      const todoStyle = first.contentWindow.getComputedStyle(todo);
      const doneStyle = first.contentWindow.getComputedStyle(done);
      check(parseFloat(todoStyle.minHeight) >= 500, '待办默认高度必须至少 500px');
      check(parseFloat(doneStyle.minHeight) >= 500, '完结默认高度必须至少 500px');
      check(todoStyle.resize === 'none' && doneStyle.resize === 'none', '富文本框不能显示拖拽手柄');

      todo.innerHTML = '<script>window.__unsafe=1<\\/script><b>保留加粗</b><span style="color:red" onclick="window.__unsafe=2">保留颜色</span><img src="x">';
      todo.dispatchEvent(new first.contentWindow.Event('input', { bubbles: true }));
      const stored = localStorage.getItem('t6-board-todo-text') || '';
      check(stored.startsWith('t6-rich-v1:'), '富文本必须使用可识别的版本前缀保存');
      check(!/script|onclick|<img/i.test(stored), '保存内容必须移除不支持或危险的标记');
      check(/<(strong|b)>保留加粗<\\/(strong|b)>/i.test(stored), '加粗格式必须保留');
      check(/color/i.test(stored), '文字颜色必须保留');

      done.innerHTML = '<br>';
      done.dispatchEvent(new first.contentWindow.Event('input', { bubbles: true }));
      check(localStorage.getItem('t6-board-done-text') === '', '清空内容必须保存为空字符串');

      first.remove();
      localStorage.setItem('t6-board-todo-text', stored);
      const second = await openBoard();
      const reloaded = second.contentDocument.getElementById('globalTodo');
      check(!reloaded.querySelector('script, img, [onclick]'), '刷新后不能恢复危险标记');
      check(/保留加粗/.test(reloaded.textContent), '刷新后必须保留文字');
      check(reloaded.querySelector('strong, b'), '刷新后必须保留加粗');
      check(reloaded.querySelector('span[style*="color"]'), '刷新后必须保留颜色');

      const editorGroups = second.contentDocument.querySelectorAll('.rich-editor');
      check(editorGroups.length === 2, '必须只有两组富文本工具栏');
      editorGroups.forEach(group => {
        check(group.querySelectorAll('.rich-toolbar').length === 1, '每个编辑框必须只有一个工具栏');
        check(group.querySelectorAll('.rich-bold').length === 1, '每个工具栏必须有一个加粗按钮');
        check(group.querySelectorAll('input.rich-color[type="color"]').length === 1, '每个工具栏必须有一个颜色选择器');
      });
      check(!second.contentDocument.querySelector('.week-label .rich-toolbar, .day .rich-toolbar'), '周记录和每日记录不能出现格式工具栏');

      reloaded.textContent = 'Alpha Beta';
      reloaded.dispatchEvent(new second.contentWindow.Event('input', { bubbles: true }));
      selectSubstring(second, reloaded, 'Alpha');
      const boldButton = reloaded.closest('.rich-editor').querySelector('.rich-bold');
      boldButton.focus();
      boldButton.click();
      check(reloaded.querySelector('strong, b')?.textContent === 'Alpha', '加粗必须应用到之前选中的文字');

      selectSubstring(second, reloaded, 'Beta');
      const colorInput = reloaded.closest('.rich-editor').querySelector('.rich-color');
      colorInput.focus();
      colorInput.value = '#ff0000';
      colorInput.dispatchEvent(new second.contentWindow.Event('change', { bubbles: true }));
      check(reloaded.querySelector('span[style*="color"]')?.textContent === 'Beta', '颜色必须应用到之前选中的文字');
      const formattedStored = localStorage.getItem('t6-board-todo-text') || '';
      check(/<(strong|b)>Alpha<\\/(strong|b)>/i.test(formattedStored), '加粗结果必须保存');
      check(/Beta/.test(formattedStored) && /color/i.test(formattedStored), '颜色结果必须保存');

      const doneEditor = second.contentDocument.getElementById('globalDone');
      doneEditor.textContent = 'Start';
      doneEditor.dispatchEvent(new second.contentWindow.Event('input', { bubbles: true }));
      placeCaretAtEnd(second, doneEditor);
      const doneBold = doneEditor.closest('.rich-editor').querySelector('.rich-bold');
      doneBold.focus();
      doneBold.click();
      second.contentDocument.execCommand('insertText', false, 'Z');
      doneEditor.dispatchEvent(new second.contentWindow.Event('input', { bubbles: true }));
      check(doneEditor.querySelector('strong, b')?.textContent === 'Z', '未选中文字时，加粗必须应用到接下来输入的文字');

      doneEditor.textContent = '';
      doneEditor.dispatchEvent(new second.contentWindow.Event('input', { bubbles: true }));
      placeCaretAtEnd(second, doneEditor);
      const pasteEvent = new second.contentWindow.Event('paste', { bubbles: true, cancelable: true });
      Object.defineProperty(pasteEvent, 'clipboardData', { value: { getData: type => type === 'text/plain' ? '<b>粘贴内容</b>' : '<b>粘贴内容</b>' } });
      doneEditor.dispatchEvent(pasteEvent);
      check(doneEditor.textContent === '<b>粘贴内容</b>', '粘贴必须保留文字内容');
      check(!doneEditor.querySelector('b'), '粘贴的 HTML 不能变成可执行格式');

      second.remove();
      const third = await openBoard();
      const formattedReload = third.contentDocument.getElementById('globalTodo');
      check(formattedReload.querySelector('strong, b')?.textContent === 'Alpha', '刷新后必须保留按钮添加的加粗');
      check(formattedReload.querySelector('span[style*="color"]')?.textContent === 'Beta', '刷新后必须保留按钮添加的颜色');

      finish({ pass: true });
    } catch (error) {
      finish({ pass: false, error: String(error?.stack || error) });
    }
  })();
</script>`;

function contentType(filePath) {
  if (filePath.endsWith('.html')) return 'text/html; charset=utf-8';
  if (filePath.endsWith('.js') || filePath.endsWith('.mjs')) return 'text/javascript; charset=utf-8';
  return 'text/plain; charset=utf-8';
}

test('bottom monthly editors persist safe rich text at a fixed tall height', async () => {
  const server = http.createServer(async (request, response) => {
    try {
      if (request.url?.startsWith('/__rich_text_test__')) {
        response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
        response.end(runnerHtml);
        return;
      }

      const requestPath = decodeURIComponent((request.url || '/').split('?')[0]);
      const filePath = path.resolve(repoRoot, '.' + (requestPath === '/' ? '/index.html' : requestPath));
      if (!filePath.startsWith(repoRoot + path.sep)) throw new Error('invalid path');
      const content = await readFile(filePath);
      response.writeHead(200, { 'content-type': contentType(filePath) });
      response.end(content);
    } catch {
      response.writeHead(404);
      response.end('not found');
    }
  });

  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  const profile = await mkdtemp(path.join(os.tmpdir(), 't6-rich-text-'));

  try {
    const { stdout } = await execFileAsync(chromePath, [
      '--headless=new',
      '--disable-gpu',
      '--disable-background-networking',
      '--disable-extensions',
      '--no-first-run',
      '--no-default-browser-check',
      '--virtual-time-budget=8000',
      '--dump-dom',
      `--user-data-dir=${profile}`,
      `http://127.0.0.1:${address.port}/__rich_text_test__`,
    ], { maxBuffer: 2_000_000, timeout: 20_000 });

    const match = stdout.match(/<pre id="result">([\s\S]*?)<\/pre>/);
    assert.ok(match, 'headless browser did not return the test result');
    const browserResult = JSON.parse(match[1].replaceAll('&amp;', '&').replaceAll('&lt;', '<').replaceAll('&gt;', '>'));
    assert.equal(browserResult.pass, true, browserResult.error || 'browser assertion failed');
  } finally {
    server.close();
    await rm(profile, { recursive: true, force: true });
  }
});
