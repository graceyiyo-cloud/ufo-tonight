"""像真人一樣連續玩：同一次打開，一晚接一晚，中間穿插暫停、返回、重來。
用法：py test/session.py <a|b|c>　a＝第 1–6 晚，b＝第 7–12 晚，c＝返回鍵、存檔、流水席。三個可以同時跑"""
import sys, time, pathlib
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent; part = sys.argv[1]; t0 = time.time(); errs = []
CLEAR = '!__ufo.busy && document.querySelector("#curtain").hidden'
# 看得到、點得到：按鈕中心點上面就是它自己
HIT = '''s=>{const e=document.querySelector(s);if(!e)return s+' 不存在';const r=e.getBoundingClientRect(),h=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2),c=getComputedStyle(e);return r.width<40||r.height<40?s+' 太小':!(h===e||e.contains(h))?s+' 被蓋住':+c.opacity<.5||c.visibility!='visible'?s+' 看不見':r.x<0||r.right>innerWidth||r.bottom>innerHeight?s+' 超出畫面':''}'''
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist']); c = b.new_context(viewport={'width': 384, 'height': 824}, has_touch=True); g = c.new_page()
    g.on('pageerror', lambda e: errs.append(str(e)[:300])); g.on('console', lambda m: errs.append(m.text[:300]) if m.type == 'error' else None)
    def save(js): c.add_init_script("if(!sessionStorage.x){sessionStorage.x=1;localStorage['ufo-tonight.v1']=JSON.stringify(%s)}" % js)
    def clear(): g.wait_for_function(CLEAR, timeout=9000)
    def hit(*L):
        for s in L:
            r = g.evaluate(HIT, s); assert not r, r
    def playing(skip=True):
        g.wait_for_function('__ufo.play && !__ufo.play.over && !__ufo.busy', timeout=9000)
        if skip: g.evaluate('__ufo.play.hold=Math.min(__ufo.play.hold,.05)')  # 關卡名稱只在第一次等完
        g.wait_for_function('__ufo.play && !__ufo.play.over && __ufo.play.on && !__ufo.busy', timeout=9000); clear(); hit('.top .ic'); assert g.evaluate('!document.querySelector("#hud").hidden && document.querySelector("#sheet").hidden')
    # 快轉時不用每格都畫，只在最後畫一次
    def run(a): return g.evaluate('a=>{const P=__ufo.play,r=P.st.render;P.st.render=()=>{};const v=hands.run(...a);P.st.render=r;P.frame(0);return v}', a)
    def at(k): return g.evaluate('__ufo.play&&__ufo.play.k') == k
    def boot(h=''): g.goto((ROOT / 'index.html').as_uri() + h); g.add_script_tag(path=str(ROOT / 'test/hands.js')); clear()
    def done(sel): g.evaluate('__ufo.play.st.fast=6'); g.wait_for_selector(sel, timeout=9000); g.wait_for_timeout(1250 if sel == '.bill' else 550)
    if part in 'ab':
        first = 1 if part == 'a' else 7; save("{n:Object.fromEntries([...Array(%d)].map((_,i)=>[i+1,2])),hint:%s}" % (first - 1, '{}' if part == 'a' else '{tap:1,loop:1}')); boot(); hit('.dish.main'); g.click('.dish.main'); g.wait_for_selector('.slip'); g.click('.row.next'); mem = []
        for k in range(first, first + 6):
            playing(k != first); assert at(str(k)), k; run([6, 0.7])
            if k % 3 == 1: g.click('.top .ic'); g.wait_for_selector('.card'); hit('[data-a=on]', '[data-a=again]', '[data-a=out]'); g.click('[data-a=on]'); g.wait_for_function('!__ufo.play.paused'); hit('.top .ic')
            if k % 3 == 2: g.go_back(); g.wait_for_selector('[data-a=again]'); g.click('[data-a=again]'); playing(); assert g.evaluate('__ufo.play.g.t') < 1.5, '重來要從頭開始'
            tries = 0
            while True:
                r = run([140, 0.62]); assert r['over'], r
                if r['over'] is True and g.evaluate("__ufo.play.g.over") == 'win': break
                done('.lose'); hit('[data-a=again]', '[data-a=out]'); tries += 1; assert tries < 4, f'第 {k} 晚一直輸'; g.click('[data-a=again]'); playing()
            done('.bill'); assert g.evaluate("k=>__ufo.S.n[k]", str(k)) >= 1; hit('[data-a=again]'); mem.append(g.evaluate('[__ufo.gfx.r.info.memory.geometries,__ufo.gfx.r.info.memory.textures]')); print(f'第 {k} 晚', r, '星', g.evaluate("k=>__ufo.S.n[k]", str(k)), mem[-1], '%.0fs' % (time.time() - t0))
            if k < 12: hit('[data-a=next]'); g.click('[data-a=next]') if k < first + 5 else None
        g.click('[data-a=out]'); g.wait_for_selector('.slip'); clear(); assert g.evaluate('location.hash') == '#menu'
        assert mem[-1][0] < mem[0][0] + 160 and mem[-1][1] < mem[0][1] + 40, ('顯示卡記憶體一直變多', mem)
    else:
        save("{n:{1:3,2:2,3:1,4:1},hint:{tap:1,loop:1},cards:['wash']}"); boot(); g.click('.dish.main'); g.wait_for_selector('.slip'); g.click('.row[data-k=feast]'); playing(); run([12, 0.6]); n0 = g.evaluate('__ufo.play.g.caught'); assert n0 > 4
        # 返回一次是暫停、再返回是菜單、再返回是首頁
        g.go_back(); g.wait_for_selector('[data-a=on]'); assert g.evaluate('__ufo.play.paused'); t = g.evaluate('__ufo.play.g.t'); g.wait_for_timeout(300); assert g.evaluate('__ufo.play.g.t') == t, '暫停時時間不能走'; g.click('[data-t=music]'); assert g.evaluate('__ufo.S.music') is False; g.go_back(); g.wait_for_selector('.slip'); clear(); assert g.evaluate('!__ufo.play'); g.go_back(); g.wait_for_selector('.home'); g.wait_for_timeout(100); assert g.evaluate('location.hash') == '#home'; print('返回鍵 OK')
        # 往前也不會壞：沒有正在玩的遊戲就退回菜單
        g.go_forward(); g.wait_for_selector('.slip'); g.go_forward(); g.wait_for_timeout(700); clear(); assert g.evaluate('location.hash') == '#menu', g.evaluate('location.hash')
        # 切到別的 App 會自動暫停
        g.click('.row[data-k="2"]'); playing(); g.evaluate("Object.defineProperty(document,'hidden',{value:true,configurable:true});document.dispatchEvent(new Event('visibilitychange'))"); g.wait_for_timeout(200); g.evaluate("Object.defineProperty(document,'hidden',{value:false,configurable:true});document.dispatchEvent(new Event('visibilitychange'))"); g.wait_for_selector('[data-a=on]'); assert g.evaluate('__ufo.play.paused'); g.click('[data-a=on]'); g.wait_for_function('!__ufo.play.paused'); print('自動暫停 OK')
        # 玩到一半重新整理：回到菜單
        g.reload(); g.add_script_tag(path=str(ROOT / 'test/hands.js')); g.wait_for_selector('.slip', timeout=9000); clear(); assert g.evaluate('__ufo.S.music') is False; print('重新整理 OK')
        # 流水席輸了：明信片、紀錄；從結果按返回要回菜單
        g.click('.row[data-k=feast]'); playing(); run([10, 0.6]); run([90, 0]); done('.lose'); hit('[data-a=again]', '[data-a=out]'); s = g.evaluate('({b:__ufo.S.best,c:__ufo.S.cards.length})'); assert s['b'] > 3 and s['c'] == 2, s; g.go_back(); g.wait_for_selector('.slip'); clear(); assert g.evaluate('location.hash') == '#menu'; assert str(s['b']) in g.inner_text('.grp.last'); print('流水席', s)
        # 連輸三次，飛碟要變慢；重來的按鈕每次都在
        g.click('.row[data-k="5"]'); playing(); f = []
        for i in range(3): f.append(g.evaluate('__ufo.play.night.fall')); run([60, 0]); done('.lose'); hit('[data-a=again]'); g.click('[data-a=again]'); playing()
        assert f[0] < f[1] < f[2], f; print('連輸會放慢', f)
        # 收藏、明信片、清除進度
        g.go_back(); g.wait_for_selector('[data-a=out]'); g.click('[data-a=out]'); g.wait_for_selector('.slip'); clear(); g.click('[data-a=up]'); g.wait_for_selector('.home'); g.click('.dish >> nth=0'); g.wait_for_selector('.album'); g.click('.pc >> nth=1'); g.wait_for_selector('.post'); g.click('#sheet [data-a=up]'); g.wait_for_function('document.querySelector("#sheet").hidden'); assert g.evaluate('location.hash') == '#album'; g.go_back(); g.wait_for_selector('.home'); g.click('.dish.pink'); g.click('[data-a=ask]'); g.click('[data-a=up]'); g.wait_for_selector('[data-a=ask]'); g.click('[data-a=ask]'); g.click('[data-a=wipe]'); g.wait_for_timeout(400); assert g.evaluate('Object.keys(__ufo.S.n).length') == 0; hit('.dish.main'); print('收藏、清除 OK')
    assert not errs, errs; b.close(); print(part, '通過 %.0f 秒' % (time.time() - t0))
