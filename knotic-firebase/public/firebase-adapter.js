/* Knotic · Firebase 어댑터
 * 앱이 쓰던 claude.use('db' | 'user' | 'downloads')를 Firebase(Auth + Firestore)로 대신해 줍니다.
 * index.html 본문은 거의 그대로 두고, 이 파일이 저장소·로그인만 바꿔 끼웁니다. */
(function () {
  'use strict';
  firebase.initializeApp(window.FIREBASE_CONFIG);
  const auth = firebase.auth();
  const fs = firebase.firestore();
  /* 오프라인에서 바꾼 내용을 기기에 보관했다가, 앱을 껐다 켜도 연결되면 서버로 보냅니다 */
  fs.enablePersistence({ synchronizeTabs: true }).catch(e => console.warn('오프라인 저장을 켜지 못했어요', e.code));

  const PAL = ['#5B8C85', '#6B7FB8', '#B0813F', '#A5566B', '#7A9457', '#7B6BA6', '#4C8FA8', '#B5675A'];
  const colorOf = id => { let h = 0; for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return PAL[h % PAL.length]; };

  /* Firestore 오류 코드를 앱이 알아듣는 코드로 변환 */
  const CODES = { 'not-found': 'invalid_argument', 'resource-exhausted': 'quota_exceeded' };
  const fix = e => { const err = new Error(e.message); err.code = CODES[e.code] || e.code; throw err; };

  const wrapDoc = p => {
    const r = fs.doc(p);
    return {
      get: () => r.get().catch(fix),
      set: d => r.set(d).catch(fix),
      merge: d => r.set(d, { merge: true }).catch(fix),
      addTo: d => r.update(Object.fromEntries(Object.entries(d).map(([k, v]) => [k, firebase.firestore.FieldValue.arrayUnion(v)]))).catch(fix),
      update: d => r.update(d).catch(fix),
      delete: () => r.delete().catch(fix),
      onSnapshot: (a, b) => r.onSnapshot(a, b)
    };
  };
  const db = { collection: n => fs.collection(n), doc: wrapDoc };

  /* 로그인 화면 (Google) */
  const authReady = new Promise(res => { const un = auth.onAuthStateChanged(u => { un(); res(u); }); });
  function loginScreen() {
    return new Promise(res => {
      const o = document.createElement('div');
      o.style.cssText = 'position:fixed;inset:0;z-index:400;display:grid;place-items:center;padding:1.2rem;background:color-mix(in srgb,var(--bg,#E5ECEE) 72%,transparent);-webkit-backdrop-filter:blur(18px);backdrop-filter:blur(18px)';
      o.innerHTML = '<div class="gate-card"><img class="gate-logo" src="icon-192.png" alt="" width="72" height="72"><h2>Knotic</h2><p>업무를 단단히 묶어, 알아차리다.<br>Google 계정으로 로그인해 주세요.</p><div class="btns"><button class="btn pri" type="button">Google로 로그인</button></div><p class="lnk" role="alert"></p></div>';
      document.body.appendChild(o);
      const msg = o.querySelector('.lnk');
      o.querySelector('button').onclick = async () => {
        msg.textContent = '';
        const prov = new firebase.auth.GoogleAuthProvider();
        try { await auth.signInWithPopup(prov); }
        catch (e) {
          if (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment') auth.signInWithRedirect(prov);
          else if (e.code !== 'auth/popup-closed-by-user' && e.code !== 'auth/cancelled-popup-request') msg.textContent = '로그인하지 못했어요. 다시 시도해 주세요. (' + e.code + ')';
        }
      };
      const un = auth.onAuthStateChanged(u => { if (u) { un(); o.remove(); res(u); } });
    });
  }

  /* 사용자/프로필 — 프로필은 매장 안에만 저장해 다른 매장에 보이지 않게 합니다 */
  const cache = new Map();
  const fresh = (e, ttl) => e && Date.now() - e.t < ttl;
  let base = '';
  const user = {
    async me() {
      let u = await authReady;
      if (!u) u = await loginScreen();
      return { id: u.uid, name: u.displayName || (u.email || '').split('@')[0] || '나' };
    },
    setStore(sid, me) {
      base = 'stores/' + sid + '/';
      cache.clear();
      fs.doc(base + 'users/' + me.id).set({ name: me.name, color: colorOf(me.id) }, { merge: true }).catch(() => {});
    },
    async can() { return true; }, // 실제 권한은 firestore.rules가 결정해요
    /* 내 권한이 바뀔 때마다 알려줌: ('admin') | ('leader'|'member', 매장id) | ('none') 초대 안 됨 | (null) 확인 못 함 */
    watchRole(cb) {
      const email = ((auth.currentUser && auth.currentUser.email) || '').toLowerCase();
      if (!email) return cb(null);
      const ref = fs.doc('invites/' + email);
      const tell = d => d && d.storeId ? cb(d.role === 'leader' ? 'leader' : 'member', d.storeId) : cb('none');
      fs.doc('admins/' + email).get().then(a => a.exists, () => false).then(isAdmin => {
        if (isAdmin) return cb('admin');
        ref.onSnapshot({ includeMetadataChanges: true }, s => {
          if (s.exists) tell(s.data());
          else if (!s.metadata.fromCache) {
            /* 내 기기의 삭제 시도가 아니라 서버가 확정한 해제인지 다시 확인 */
            fs.waitForPendingWrites()
              .then(() => ref.get({ source: 'server' }))
              .then(x => { if (!x.exists) cb('none'); }, () => {});
          }
        }, () => cb(null));
      });
    },
    async profiles(ids) {
      const out = {};
      await Promise.all(ids.map(async id => {
        let e = cache.get(id);
        if (!fresh(e, e && e.v ? 300000 : 30000)) {
          try { const s = await fs.doc(base + 'users/' + id).get(); e = { v: s.exists ? s.data() : null, t: Date.now() }; cache.set(id, e); }
          catch (_) { e = { v: null, t: Date.now() }; cache.set(id, e); }
        }
        if (e && e.v) out[id] = e.v;
      }));
      return out;
    },
    async search(q) {
      let e = cache.get('*all');
      if (!fresh(e, 30000)) {
        const s = await fs.collection(base + 'users').get();
        e = { v: s.docs.map(d => ({ id: d.id, name: d.data().name || '팀원', color: d.data().color || colorOf(d.id) })), t: Date.now() };
        cache.set('*all', e);
      }
      const k = String(q || '').trim().toLowerCase();
      return e.v.filter(h => !k || h.name.toLowerCase().includes(k));
    }
  };

  /* CSV 내보내기 */
  const downloads = {
    async save({ filename, data }) {
      const b = new Blob([data], { type: 'text/csv;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(b); a.download = filename;
      document.body.appendChild(a); a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    }
  };

  /* 이 기기에 남은 데이터 지우기 (로그아웃·접속 해제) */
  const wipe = async () => {
    try { await fs.terminate(); await fs.clearPersistence(); } catch (e) { console.warn(e.code); }
  };
  window.madiWipe = wipe;
  window.madiLogout = async () => {
    let sent = true;
    try {
      sent = await Promise.race([
        fs.waitForPendingWrites().then(() => true),
        new Promise(r => setTimeout(() => r(false), 3000))
      ]);
    } catch (_) { /* 접속이 해제돼 이미 닫힌 상태 */ }
    if (!sent && !window.confirm('아직 서버에 저장되지 않은 변경이 있어요. 로그아웃하면 사라져요. 계속할까요?')) return;
    await wipe();
    await auth.signOut();
    location.reload();
  };
  window.claude = { use: async n => ({ db, user, downloads }[n] || null) };
})();
