import { useState, useEffect, useCallback, useRef } from "react";
import { Radar, RadarChart, PolarGrid, PolarAngleAxis, ResponsiveContainer } from "recharts";
import { createClient } from '@supabase/supabase-js';

// ─── SUPABASE ─────────────────────────────────────────────────────────────────
const SUPA_URL  = "https://xtekvfwgjbxlkpexgerd.supabase.co";
const SUPA_KEY  = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inh0ZWt2ZndnamJ4bGtwZXhnZXJkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk3ODU2NzMsImV4cCI6MjA5NTM2MTY3M30.y7KeVbljxuCwVIi0zC6VOWYZ9mGGhWvYmrazP_apKRg";
const sb        = createClient(SUPA_URL, SUPA_KEY);
const ROW_ID    = "solo_user";

async function dbLoad() {
  const { data, error } = await sb.from("user_state").select("data").eq("id", ROW_ID).single();
  if (error) { console.error("dbLoad:", error); return null; }
  return data?.data || null;
}

async function dbSave(state) {
  const { error } = await sb.from("user_state").upsert({ id: ROW_ID, data: state, updated_at: new Date().toISOString() });
  if (error) console.error("dbSave:", error);
}

// ─── SKILLS ───────────────────────────────────────────────────────────────────
const SKILLS = [
  { id:"physical",  name:"Fiziksel Sağlık",    short:"FİZİK",   icon:"🏃", color:"#e74c3c" },
  { id:"mental",    name:"Zihinsel Gelişim",    short:"ZİHİN",   icon:"🧠", color:"#9b59b6" },
  { id:"focus",     name:"Odak & Üretkenlik",   short:"ODAK",    icon:"🎯", color:"#3498db" },
  { id:"creative",  name:"Yaratıcılık",         short:"YARATICI",icon:"💡", color:"#f39c12" },
  { id:"financial", name:"Finansal Disiplin",   short:"FİNANS",  icon:"💰", color:"#2ecc71" },
  { id:"social",    name:"Sosyal Etki",          short:"SOSYAL",  icon:"🤝", color:"#1abc9c" },
  { id:"emotional", name:"Duygusal Zeka",        short:"DUYGU",   icon:"🧘", color:"#e67e22" },
  { id:"career",    name:"Kariyer & Liderlik",   short:"KARİYER", icon:"🚀", color:"#c0392b" },
];

const skillLevel  = xp => Math.floor(Math.sqrt(Math.max(0,xp)/100))+1;
const skillLvXp   = lvl => Math.pow(lvl-1,2)*100;
const skillNxtXp  = lvl => Math.pow(lvl,2)*100;
const calcLevel   = xp  => Math.floor(Math.sqrt(Math.max(0,xp)/100))+1;
const levelXp     = lvl => Math.pow(lvl-1,2)*100;
const levelNxtXp  = lvl => Math.pow(lvl,2)*100;

const DIFF = {
  easy:   { label:"Kolay", xp:10,  coin:5  },
  medium: { label:"Orta",  xp:25,  coin:10 },
  hard:   { label:"Zor",   xp:50,  coin:25 },
};

const BADGES = [
  { id:"b1", name:"İlk Adım",     icon:"🎯", desc:"İlk görev",          ok:s=>s.totalDone>=1 },
  { id:"b2", name:"7 Gün",        icon:"🔥", desc:"7g streak",           ok:s=>s.maxStreak>=7 },
  { id:"b3", name:"30 Gün",       icon:"🌙", desc:"30g streak",          ok:s=>s.maxStreak>=30 },
  { id:"b4", name:"Disiplinli",   icon:"💎", desc:"Borçsuz 7 gün",       ok:s=>(s.debtFreeDays||0)>=7 },
  { id:"b5", name:"Kahraman",     icon:"👑", desc:"Seviye 10",           ok:s=>calcLevel(s.xp)>=10 },
  { id:"b6", name:"50 Görev",     icon:"💯", desc:"50 görev",            ok:s=>s.totalDone>=50 },
  { id:"b7", name:"Engel Aşıcı",  icon:"⚡", desc:"1 engel aşıldı",     ok:s=>(s.milestonesCleared||0)>=1 },
  { id:"b8", name:"Vizyon Sahibi",icon:"🌟", desc:"3 vizyon kartı",      ok:s=>(s.visions||[]).length>=3 },
];

const todayStr = () => new Date().toISOString().split("T")[0];
const weekKey  = () => {
  const d=new Date(),day=d.getDay();
  const m=new Date(d); m.setDate(d.getDate()-day+(day===0?-6:1));
  return m.toISOString().split("T")[0];
};

const DEFAULTS = {
  hero:null, xp:0, coins:0, hp:100, maxHp:100,
  skillXp:{}, habits:[], projects:[], milestones:[],
  weeklyGoals:[], marketItems:[], visions:[],
  dailyLog:{}, weeklyLog:{}, financeLog:[],
  streak:0, maxStreak:0, lastActiveDate:null,
  earnedBadges:[], totalDone:0, milestonesCleared:0,
  debtFreeDays:0, lastDebtDate:null, catchupTickets:0,
  settings:{ xpMultiplier:1, hpPenaltyRate:1, badHpPenalty:20 },
};

// ─── APP ──────────────────────────────────────────────────────────────────────
export default function App() {
  const [G,       setG]       = useState(null);        // null = loading
  const [syncing, setSyncing] = useState(false);
  const [syncOk,  setSyncOk]  = useState(null);        // true/false/null
  const [view,    setView]    = useState("dashboard");
  const [modal,   setModal]   = useState(null);
  const [flash,   setFlash]   = useState(null);
  const [notif,   setNotif]   = useState(null);
  const saveTimer = useRef(null);
  const notifTimer= useRef(null);

  // ── Initial load from Supabase
  useEffect(() => {
    (async () => {
      const remote = await dbLoad();
      if (remote && remote.hero) {
        setG({ ...DEFAULTS, ...remote });
      } else {
        // First time — try localStorage fallback
        try {
          const local = localStorage.getItem("lrpg_v4");
          if (local) { const parsed = JSON.parse(local); setG({ ...DEFAULTS, ...parsed }); }
          else setG(DEFAULTS);
        } catch { setG(DEFAULTS); }
      }
    })();
  }, []);

  // ── Debounced save: local immediately + Supabase after 800ms
  const save = useCallback((s) => {
    localStorage.setItem("lrpg_v4", JSON.stringify(s));
    clearTimeout(saveTimer.current);
    setSyncing(true); setSyncOk(null);
    saveTimer.current = setTimeout(async () => {
      await dbSave(s);
      setSyncing(false); setSyncOk(true);
      setTimeout(() => setSyncOk(null), 2000);
    }, 800);
  }, []);

  const upd = useCallback(fn => {
    setG(prev => {
      const next = { ...prev, ...(typeof fn==="function" ? fn(prev) : fn) };
      save(next);
      return next;
    });
  }, [save]);

  const toast = useCallback((msg, type="ok") => {
    setNotif({msg,type}); clearTimeout(notifTimer.current);
    notifTimer.current = setTimeout(()=>setNotif(null), 3200);
  }, []);

  const dmgFlash  = useCallback(()=>{ setFlash("red");  setTimeout(()=>setFlash(null),600); },[]);
  const goldFlash = useCallback(()=>{ setFlash("gold"); setTimeout(()=>setFlash(null),600); },[]);

  // ── Streak / debt check
  useEffect(() => {
    if (!G?.hero) return;
    const today=todayStr(), yest=new Date(Date.now()-86400000).toISOString().split("T")[0];
    if (G.lastActiveDate && G.lastActiveDate!==today && G.lastActiveDate!==yest) {
      const pen=Math.floor(G.xp*0.05*(G.settings?.hpPenaltyRate||1));
      upd(s=>({streak:0, xp:Math.max(0,s.xp-pen), hp:Math.max(1,s.hp-5)}));
      toast(`Streak sıfırlandı 😢 -5HP ${pen?`-${pen}XP`:""}`, "err");
    }
    if (G.coins<0 && G.lastDebtDate!==today) {
      upd(s=>({hp:Math.max(1,s.hp-5), lastDebtDate:today, debtFreeDays:0}));
      toast("Borç cezası: -5 HP 💸","err");
    } else if (G.coins>=0 && G.lastDebtDate!==today) {
      upd(s=>({debtFreeDays:(s.debtFreeDays||0)+1, lastDebtDate:today}));
    }
  }, [G?.hero]);

  // ── Badge check
  useEffect(() => {
    if (!G?.hero) return;
    const fresh=BADGES.filter(b=>!G.earnedBadges.includes(b.id)&&b.ok(G));
    if (fresh.length) {
      upd(s=>({earnedBadges:[...s.earnedBadges,...fresh.map(b=>b.id)]}));
      fresh.forEach(b=>toast(`🏆 Rozet: ${b.name} ${b.icon}`,"gold"));
    }
  }, [G?.totalDone, G?.maxStreak, G?.milestonesCleared, G?.xp, G?.visions?.length]);

  // ─── LOADING SCREEN
  if (G===null) return (
    <div style={{...S.app,display:"flex",alignItems:"center",justifyContent:"center",minHeight:"100vh"}}>
      <style>{CSS}</style>
      <div style={{textAlign:"center"}}>
        <div style={{fontSize:28,color:"#f1c40f",fontWeight:900,letterSpacing:4,marginBottom:12}}>⚡ LIFE RPG</div>
        <div style={{color:"#333",fontSize:11,letterSpacing:2}}>YÜKLENIYOR...</div>
        <div style={S.spinner} />
      </div>
    </div>
  );

  if (!G.hero) return <HeroSetup onDone={hero=>upd({...DEFAULTS,hero})} />;

  // ── Derived
  const level   = calcLevel(G.xp);
  const lvXp    = levelXp(level), lvNext=levelNxtXp(level);
  const xpPct   = Math.min(100,Math.round(((G.xp-lvXp)/(lvNext-lvXp))*100));
  const hpPct   = Math.min(100,Math.round((G.hp/G.maxHp)*100));
  const today   = todayStr();
  const todayLog= G.dailyLog[today]||[];

  // ── Complete task
  const doComplete = (item, isQuest=false, projectId=null) => {
    if (!isQuest && todayLog.includes(item.id)) { toast("Bugün zaten tamamladın ✅","info"); return; }
    const isBad = item.taskType==="BAD_HABIT";
    const diff  = DIFF[item.difficulty||"medium"];
    const mult  = G.settings?.xpMultiplier||1;
    const gainXp= isBad?0:Math.round(diff.xp*mult);
    const loseXp= isBad?Math.round(diff.xp*mult):0;
    const gainC = isBad?0:diff.coin;
    const hpDmg = isBad?(G.settings?.badHpPenalty||20):0;

    const newLog= {...G.dailyLog,[today]:[...todayLog,item.id]};
    const rawXp = Math.max(0,G.xp+gainXp-loseXp);
    const newLvl= calcLevel(rawXp);
    const lvlUp = newLvl>level;
    const sid   = item.skillId;
    const newSkXp=sid?{...G.skillXp,[sid]:((G.skillXp||{})[sid]||0)+gainXp}:G.skillXp;

    const yest=new Date(Date.now()-86400000).toISOString().split("T")[0];
    const wasActive=G.lastActiveDate===yest||G.lastActiveDate===today;
    const newStr=!isBad?(G.lastActiveDate===today?G.streak:wasActive?G.streak+1:1):G.streak;

    // Milestone damage
    let milestones=[...G.milestones];
    let bonusXp=0,bonusC=0;
    if (!isBad) {
      milestones=milestones.map(m=>{
        if(!m.active||m.cleared) return m;
        if(m.skillId&&m.skillId!==sid) return m;
        const newHp=Math.max(0,m.hp-gainXp);
        const cleared=newHp<=0;
        if(cleared&&!m.cleared){ bonusXp+=m.xpReward; bonusC+=m.coinReward; }
        return {...m,hp:newHp,cleared};
      });
    }
    if(bonusXp){ setTimeout(()=>{ toast(`⚡ ENGEL AŞILDI! +${bonusXp}XP +${bonusC}🪙`,"gold"); goldFlash(); },100); }

    // Project quest
    let projects=G.projects;
    if(isQuest&&projectId){
      projects=G.projects.map(p=>{
        if(p.id!==projectId) return p;
        const total=(p.quests||[]).length;
        const fracXp=total?Math.round(p.totalXp/total):0;
        const fracC =total?Math.round(p.totalCoins/total):0;
        return{...p,quests:p.quests.map(q=>q.id===item.id?{...q,done:true}:q),earnedXp:(p.earnedXp||0)+fracXp,earnedCoins:(p.earnedCoins||0)+fracC};
      });
    }

    // Game Over
    const newHp=Math.max(0,G.hp-hpDmg);
    if(newHp<=0){
      upd(s=>({hp:100,coins:Math.floor(s.coins*0.5),xp:levelXp(calcLevel(s.xp)),streak:0,dailyLog:newLog}));
      dmgFlash(); toast("💀 GAME OVER! Coin %50 ve level XP sıfırlandı.","err"); return;
    }

    upd(s=>({
      dailyLog:newLog, xp:rawXp+bonusXp, coins:s.coins+gainC+bonusC,
      hp:newHp, skillXp:newSkXp,
      streak:newStr, maxStreak:Math.max(s.maxStreak,newStr),
      lastActiveDate:!isBad?today:s.lastActiveDate,
      totalDone:!isBad?s.totalDone+1:s.totalDone,
      milestones, milestonesCleared:s.milestonesCleared+(bonusXp?1:0), projects,
    }));

    if(isBad){ dmgFlash(); toast(`💔 Kötü alışkanlık! -${hpDmg}HP -${loseXp}XP`,"err"); }
    else if(lvlUp){ goldFlash(); toast(`⬆️ SEVİYE ${newLvl}! +${gainXp}XP`,"gold"); }
    else toast(`+${gainXp}XP  +${gainC}🪙  ${SKILLS.find(sk=>sk.id===sid)?.icon||""}`, "ok");
  };

  const radarData=SKILLS.map(sk=>{
    const xp=(G.skillXp||{})[sk.id]||0;
    return{skill:sk.short,value:Math.min(100,skillLevel(xp)*5),fullMark:100};
  });

  return (
    <div style={{...S.app,...(flash==="red"?{outline:"3px solid #e74c3c"}:flash==="gold"?{outline:"3px solid #f1c40f"}:{})}}>
      <style>{CSS}</style>
      {notif && <Toast msg={notif.msg} type={notif.type} />}
      {flash==="red" && <div style={S.redFlash} />}

      {/* HEADER */}
      <header style={S.header}>
        <div style={S.heroRow}>
          <div style={S.avatar}>{G.hero.name[0].toUpperCase()}</div>
          <div>
            <div style={S.heroName}>{G.hero.name}</div>
            <div style={S.heroMeta}>LV.{level} · {G.xp} XP</div>
          </div>
        </div>
        <div style={{display:"flex",gap:5,alignItems:"center"}}>
          {/* Sync indicator */}
          <div title={syncing?"Kaydediliyor...":syncOk?"Senkron ✓":""}
            style={{width:7,height:7,borderRadius:"50%",background:syncing?"#f39c12":syncOk===true?"#2ecc71":"#2a2a2a",transition:"background .3s",marginRight:2}} />
          <Pill icon="🪙" val={G.coins} color={G.coins<0?"#e74c3c":"#f1c40f"} />
          <Pill icon="🔥" val={`${G.streak}g`} color="#e67e22" />
        </div>
      </header>

      {/* BARS */}
      <div style={S.barsWrap}>
        <MiniBar label={`XP LV${level}→${level+1}`} pct={xpPct} color="#f1c40f" right={`${G.xp-lvXp}/${lvNext-lvXp}`} />
        <MiniBar label="HP" pct={hpPct} color={hpPct>60?"#2ecc71":hpPct>30?"#f39c12":"#e74c3c"} right={`${G.hp}/${G.maxHp}`} />
      </div>

      {/* NAV */}
      <nav style={S.nav}>
        {[["dashboard","🏠","Panel"],["habits","✅","Görevler"],["projects","🗺️","Projeler"],["milestones","⚡","Engeller"],["market","🛒","Market"],["vision","🌟","Vizyon"],["profile","👤","Profil"]].map(([id,ico,lbl])=>(
          <button key={id} onClick={()=>setView(id)} style={{...S.navBtn,...(view===id?S.navActive:{})}}>
            <span style={{fontSize:15}}>{ico}</span>
            <span style={{fontSize:8}}>{lbl}</span>
          </button>
        ))}
      </nav>

      {/* CONTENT */}
      <main style={S.main}>
        {view==="dashboard"  && <Dashboard  G={G} radarData={radarData} level={level} todayLog={todayLog} doComplete={doComplete} />}
        {view==="habits"     && <Habits     G={G} todayLog={todayLog} doComplete={doComplete} upd={upd} onAdd={()=>setModal("habit")} />}
        {view==="projects"   && <Projects   G={G} todayLog={todayLog} doComplete={doComplete} upd={upd} toast={toast} onAdd={()=>setModal("project")} />}
        {view==="milestones" && <Milestones G={G} upd={upd} toast={toast} onAdd={()=>setModal("milestone")} />}
        {view==="market"     && <Market     G={G} upd={upd} toast={toast} dmgFlash={dmgFlash} />}
        {view==="vision"     && <Vision     G={G} upd={upd} toast={toast} />}
        {view==="profile"    && <Profile    G={G} level={level} upd={upd} toast={toast} setModal={setModal} save={save} />}
      </main>

      {modal==="habit"     && <HabitModal     onClose={()=>setModal(null)} upd={upd} toast={toast} />}
      {modal==="project"   && <ProjectModal   onClose={()=>setModal(null)} upd={upd} toast={toast} />}
      {modal==="milestone" && <MilestoneModal onClose={()=>setModal(null)} upd={upd} toast={toast} />}
      {modal==="settings"  && <SettingsModal  G={G} onClose={()=>setModal(null)} upd={upd} toast={toast} />}
    </div>
  );
}

// ─── HERO SETUP ───────────────────────────────────────────────────────────────
function HeroSetup({ onDone }) {
  const [name, setName] = useState("");
  return (
    <div style={S.setupWrap}>
      <style>{CSS}</style>
      <div style={S.setupCard}>
        <div style={S.logo}>⚡ LIFE RPG</div>
        <div style={S.logoSub}>İkinci Beyin · Kişisel Performans</div>
        <div style={{marginBottom:20}}>
          <label style={S.lbl}>Kahraman Adı</label>
          <input style={{...S.inp,textAlign:"center",fontSize:16}} placeholder="Adını gir..."
            value={name} onChange={e=>setName(e.target.value)}
            onKeyDown={e=>e.key==="Enter"&&name.trim()&&onDone({name:name.trim()})} />
        </div>
        <button style={{...S.btnPri,opacity:name.trim()?1:.4}} disabled={!name.trim()} onClick={()=>onDone({name:name.trim()})}>
          Sistemi Başlat 🚀
        </button>
      </div>
    </div>
  );
}

// ─── DASHBOARD ────────────────────────────────────────────────────────────────
function Dashboard({ G, radarData, level, todayLog, doComplete }) {
  const todayHabits=(G.habits||[]).filter(h=>h.taskType!=="BAD_HABIT").slice(0,4);
  return (
    <div>
      <SecTitle>📊 Yetenek Radarı</SecTitle>
      <div style={S.radarBox}>
        <ResponsiveContainer width="100%" height={200}>
          <RadarChart data={radarData} margin={{top:8,right:16,bottom:8,left:16}}>
            <PolarGrid stroke="#1a1a1f" />
            <PolarAngleAxis dataKey="skill" tick={{fill:"#3a3a3a",fontSize:9,fontFamily:"inherit"}} />
            <Radar dataKey="value" stroke="#f1c40f" fill="#f1c40f" fillOpacity={0.12} strokeWidth={1.5} />
          </RadarChart>
        </ResponsiveContainer>
      </div>

      <SecTitle>🧩 Yetenek Seviyeleri</SecTitle>
      <div style={{display:"flex",flexDirection:"column",gap:5}}>
        {SKILLS.map(sk=>{
          const xp=(G.skillXp||{})[sk.id]||0, lvl=skillLevel(xp);
          const cur=skillLvXp(lvl), nxt=skillNxtXp(lvl);
          const pct=nxt===cur?100:Math.min(100,Math.round(((xp-cur)/(nxt-cur))*100));
          return (
            <div key={sk.id} style={S.skillRow}>
              <span style={{width:16,fontSize:13,textAlign:"center"}}>{sk.icon}</span>
              <span style={{width:54,fontSize:9,color:sk.color,fontWeight:700,letterSpacing:.3}}>{sk.short}</span>
              <span style={{width:26,fontSize:9,color:"#333"}}>LV{lvl}</span>
              <div style={{flex:1,height:4,background:"#111115",borderRadius:2,overflow:"hidden"}}>
                <div style={{height:"100%",width:`${pct}%`,background:sk.color,borderRadius:2,transition:"width .4s"}} />
              </div>
              <span style={{width:54,fontSize:8,color:"#2a2a2a",textAlign:"right"}}>{xp-cur}/{nxt-cur}</span>
            </div>
          );
        })}
      </div>

      <SecTitle>📅 Bugün ({todayLog.length}/{(G.habits||[]).filter(h=>h.taskType!=="BAD_HABIT").length})</SecTitle>
      {todayHabits.length===0
        ? <Empty icon="✅" txt="Görevler sekmesinden alışkanlık ekle" />
        : <div style={S.list}>{todayHabits.map(h=><HabitCard key={h.id} item={h} done={todayLog.includes(h.id)} onTap={()=>doComplete(h)} />)}</div>
      }

      {(G.milestones||[]).filter(m=>m.active&&!m.cleared).slice(0,2).map(m=>(
        <div key={m.id} style={{...S.card,borderColor:"#f39c1233",marginTop:5}}>
          <div style={{flex:1}}>
            <div style={{fontWeight:700,color:"#f39c12",fontSize:12}}>⚡ {m.name}</div>
            <div style={{height:3,background:"#111115",borderRadius:2,overflow:"hidden",marginTop:4}}>
              <div style={{height:"100%",width:`${Math.min(100,Math.round(((m.maxHp-m.hp)/m.maxHp)*100))}%`,background:"#f39c12",borderRadius:2,transition:"width .4s"}} />
            </div>
            <div style={{fontSize:9,color:"#333",marginTop:2}}>{m.maxHp-m.hp}/{m.maxHp} hasar verildi</div>
          </div>
        </div>
      ))}
    </div>
  );
}

// ─── HABITS ───────────────────────────────────────────────────────────────────
function Habits({ G, todayLog, doComplete, upd, onAdd }) {
  const good=(G.habits||[]).filter(h=>h.taskType!=="BAD_HABIT");
  const bad =(G.habits||[]).filter(h=>h.taskType==="BAD_HABIT");
  const del =id=>upd(s=>({habits:s.habits.filter(h=>h.id!==id)}));
  return (
    <div>
      <RowHead title="✅ Alışkanlıklar" onAdd={onAdd} />
      {good.length===0?<Empty icon="🌱" txt="İlk alışkanlığını ekle!" />:
        <div style={S.list}>{good.map(h=><HabitCard key={h.id} item={h} done={todayLog.includes(h.id)} onTap={()=>doComplete(h)} onDel={()=>del(h.id)} />)}</div>}
      <SecTitle>💔 Kötü Alışkanlıklar</SecTitle>
      {bad.length===0?<Empty icon="😈" txt="Yok — harika!" />:
        <div style={S.list}>{bad.map(h=><HabitCard key={h.id} item={h} done={false} bad onTap={()=>doComplete(h)} onDel={()=>del(h.id)} />)}</div>}
    </div>
  );
}

// ─── PROJECTS ─────────────────────────────────────────────────────────────────
function Projects({ G, todayLog, doComplete, upd, toast, onAdd }) {
  const [open, setOpen]=useState(null);
  const [addQ, setAddQ]=useState(null);
  const [qname,setQname]=useState("");
  return (
    <div>
      <RowHead title="🗺️ Projeler" onAdd={onAdd} />
      {(G.projects||[]).length===0?<Empty icon="🗺️" txt="Proje ekle!" />:
        <div style={S.list}>{(G.projects||[]).map(p=>{
          const total=(p.quests||[]).length, done=(p.quests||[]).filter(q=>q.done).length;
          const pct=total?Math.round((done/total)*100):0;
          const sk=SKILLS.find(s=>s.id===p.skillId);
          const isOpen=open===p.id;
          return (
            <div key={p.id} style={{...S.card,flexDirection:"column",alignItems:"stretch",gap:0,padding:"10px 11px"}}>
              <div style={{display:"flex",alignItems:"center",gap:8,cursor:"pointer"}} onClick={()=>setOpen(isOpen?null:p.id)}>
                <span style={{fontSize:18}}>{sk?.icon||"🗺️"}</span>
                <div style={{flex:1}}>
                  <div style={{fontWeight:700,color:"#ddd",fontSize:13}}>{p.name}</div>
                  <div style={{display:"flex",gap:5,marginTop:2,alignItems:"center"}}>
                    {sk&&<SkillTag sk={sk} small />}
                    <span style={{fontSize:9,color:"#333"}}>{done}/{total} · {pct}%</span>
                  </div>
                </div>
                <span style={{color:"#2a2a2a",fontSize:11}}>{isOpen?"▲":"▼"}</span>
              </div>
              <div style={{height:2,background:"#111115",borderRadius:1,overflow:"hidden",marginTop:7}}>
                <div style={{height:"100%",width:`${pct}%`,background:sk?.color||"#f1c40f",transition:"width .4s"}} />
              </div>
              {isOpen&&(
                <div style={{marginTop:9}}>
                  {(p.quests||[]).map(q=>(
                    <div key={q.id} style={{...S.card,marginBottom:4,opacity:q.done?.7:1,padding:"8px 10px"}}>
                      <div style={{flex:1,fontSize:12,color:q.done?"#2ecc71":"#bbb",textDecoration:q.done?"line-through":"none"}}>{q.name}</div>
                      <div style={{fontSize:9,color:"#333",marginRight:6}}>+{Math.round(p.totalXp/Math.max(1,p.quests.length))}XP</div>
                      {!q.done&&<button style={S.checkBtn} onClick={()=>doComplete({...q,skillId:p.skillId},true,p.id)}>✓</button>}
                    </div>
                  ))}
                  {addQ===p.id?(
                    <div style={{display:"flex",gap:5,marginTop:5}}>
                      <input style={{...S.inp,flex:1,fontSize:11}} placeholder="Quest adı..." value={qname} onChange={e=>setQname(e.target.value)}
                        onKeyDown={e=>{ if(e.key==="Enter"&&qname.trim()){ upd(s=>({projects:s.projects.map(x=>x.id===p.id?{...x,quests:[...(x.quests||[]),{id:Date.now().toString(),name:qname,difficulty:"medium",done:false}]}:x)})); setQname(""); setAddQ(null); toast("Quest eklendi!","ok"); } }} />
                      <button style={S.btnSm} onClick={()=>{ if(!qname.trim())return; upd(s=>({projects:s.projects.map(x=>x.id===p.id?{...x,quests:[...(x.quests||[]),{id:Date.now().toString(),name:qname,difficulty:"medium",done:false}]}:x)})); setQname(""); setAddQ(null); toast("Quest eklendi!","ok"); }}>✓</button>
                      <button style={S.btnSm} onClick={()=>setAddQ(null)}>✕</button>
                    </div>
                  ):(
                    <button style={{...S.btnSm,width:"100%",marginTop:6}} onClick={()=>setAddQ(p.id)}>+ Quest Ekle</button>
                  )}
                </div>
              )}
            </div>
          );
        })}</div>
      }
    </div>
  );
}

// ─── MILESTONES ───────────────────────────────────────────────────────────────
function Milestones({ G, upd, toast, onAdd }) {
  return (
    <div>
      <RowHead title="⚡ Büyük Engeller" onAdd={onAdd} />
      <div style={{fontSize:10,color:"#2a2a2a",marginBottom:10,lineHeight:1.7}}>Kronik sorunlarını ve büyük hedeflerini buraya ekle. İlgili görevler tamamlandıkça otomatik hasar verilir.</div>
      {(G.milestones||[]).length===0?<Empty icon="⚡" txt="Büyük engel ekle!" />:
        <div style={S.list}>{(G.milestones||[]).map(m=>{
          const sk=SKILLS.find(s=>s.id===m.skillId);
          const dmg=m.maxHp-m.hp, pct=Math.min(100,Math.round((dmg/m.maxHp)*100));
          return (
            <div key={m.id} style={{...S.card,flexDirection:"column",alignItems:"stretch",...(m.cleared?{borderColor:"#2ecc7122",opacity:.6}:{})}}>
              <div style={{display:"flex",gap:8,alignItems:"center"}}>
                <span style={{fontSize:22}}>{m.icon||"⚡"}</span>
                <div style={{flex:1}}>
                  <div style={{fontWeight:700,color:m.cleared?"#2ecc71":"#f39c12",fontSize:13}}>{m.cleared?"✅ ":""}{m.name}</div>
                  <div style={{display:"flex",gap:5,marginTop:2}}>
                    {sk&&<SkillTag sk={sk} small />}
                    <span style={{fontSize:9,color:"#333"}}>+{m.xpReward}XP +{m.coinReward}🪙</span>
                  </div>
                </div>
                {!m.cleared&&!m.active&&(
                  <button style={{...S.btnSm,fontSize:10}} onClick={()=>{ upd(s=>({milestones:s.milestones.map(x=>x.id===m.id?{...x,active:true}:x)})); toast(`⚡ ${m.name} aktif!`,"ok"); }}>Başlat</button>
                )}
                {m.active&&!m.cleared&&<span style={{fontSize:9,color:"#f39c12",fontWeight:700}}>AKTİF</span>}
              </div>
              <div style={{height:4,background:"#111115",borderRadius:2,overflow:"hidden",marginTop:7}}>
                <div style={{height:"100%",width:`${pct}%`,background:m.cleared?"#2ecc71":"#f39c12",borderRadius:2,transition:"width .4s"}} />
              </div>
              <div style={{display:"flex",justifyContent:"space-between",marginTop:2}}>
                <span style={{fontSize:9,color:"#2a2a2a"}}>{dmg}/{m.maxHp} hasar</span>
                <span style={{fontSize:9,color:"#2a2a2a"}}>{pct}% aşıldı</span>
              </div>
            </div>
          );
        })}</div>
      }
    </div>
  );
}

// ─── MARKET ───────────────────────────────────────────────────────────────────
function Market({ G, upd, toast, dmgFlash }) {
  const [f,setF]=useState({name:"",cost:100});
  return (
    <div>
      <SecTitle>🛒 Ödül Market</SecTitle>
      {G.coins<0&&<div style={S.warnBox}>⚠️ Bakiye ekside! Her gün -5 HP borç cezası.</div>}
      <div style={{display:"flex",gap:6,marginBottom:10}}>
        <input style={{...S.inp,flex:1,fontSize:12}} placeholder="Ödül adı" value={f.name} onChange={e=>setF({...f,name:e.target.value})} />
        <input style={{...S.inp,width:60,fontSize:12}} type="number" placeholder="🪙" value={f.cost} onChange={e=>setF({...f,cost:+e.target.value||0})} />
        <button style={S.btnSm} onClick={()=>{ if(!f.name.trim()||!f.cost)return; upd(s=>({marketItems:[...(s.marketItems||[]),{id:Date.now().toString(),name:f.name,cost:f.cost,bought:false}]})); setF({name:"",cost:100}); toast("Ödül eklendi!","ok"); }}>+</button>
      </div>
      <div style={{...S.card,borderColor:"#9b59b633",marginBottom:10}}>
        <div style={{flex:1}}>
          <div style={{fontWeight:700,color:"#9b59b6",fontSize:12}}>🎫 Telafi Bileti</div>
          <div style={{fontSize:10,color:"#444",marginTop:1}}>Kaçırılan görev için. Eldeki: {G.catchupTickets||0}</div>
        </div>
        <button style={{...S.btnSm,color:"#9b59b6",borderColor:"#9b59b633",fontSize:10}} onClick={()=>{ if(G.coins<50){toast("Yeterli coin yok","err");return;} upd(s=>({coins:s.coins-50,catchupTickets:(s.catchupTickets||0)+1})); toast("🎫 Telafi Bileti alındı! -50🪙","ok"); }}>50🪙</button>
      </div>
      {(G.marketItems||[]).filter(i=>!i.bought).length===0?<Empty icon="🎁" txt="Ödül ekle, coin harca!" />:
        <div style={S.list}>{(G.marketItems||[]).filter(i=>!i.bought).map(i=>(
          <div key={i.id} style={S.card}>
            <div style={{flex:1}}>
              <div style={{fontWeight:600,color:"#ddd",fontSize:13}}>{i.name}</div>
              <div style={{fontSize:10,color:"#333"}}>{i.cost}🪙</div>
            </div>
            <button style={{...S.btnSm,color:"#f1c40f",borderColor:"#f1c40f33",fontSize:11}} onClick={()=>{ upd(s=>({coins:s.coins-i.cost,marketItems:s.marketItems.map(x=>x.id===i.id?{...x,bought:true}:x)})); if(G.coins-i.cost<0){dmgFlash();toast(`Alındı — bakiye ekside!`,"err");}else toast(`✅ ${i.name} alındı!`,"ok"); }}>Satın Al</button>
            <Xbtn onClick={()=>upd(s=>({marketItems:s.marketItems.filter(x=>x.id!==i.id)}))} />
          </div>
        ))}</div>
      }
    </div>
  );
}

// ─── VISION ───────────────────────────────────────────────────────────────────
function Vision({ G, upd, toast }) {
  const [text,setText]=useState("");
  return (
    <div>
      <SecTitle>🌟 Vizyon Panosu</SecTitle>
      <div style={{fontSize:10,color:"#2a2a2a",marginBottom:12,lineHeight:1.8}}>Nihai hayat amacını ve büyük vizyonlarını buraya yaz.</div>
      <div style={{display:"flex",gap:6,marginBottom:12}}>
        <input style={{...S.inp,flex:1,fontSize:12}} placeholder="Bir vizyon kartı ekle..." value={text} onChange={e=>setText(e.target.value)}
          onKeyDown={e=>{ if(e.key==="Enter"&&text.trim()){ upd(s=>({visions:[...(s.visions||[]),{id:Date.now().toString(),text:text.trim(),date:todayStr()}]})); setText(""); toast("Vizyon eklendi 🌟","gold"); } }} />
        <button style={S.btnSm} onClick={()=>{ if(!text.trim())return; upd(s=>({visions:[...(s.visions||[]),{id:Date.now().toString(),text:text.trim(),date:todayStr()}]})); setText(""); toast("Vizyon eklendi 🌟","gold"); }}>+ Ekle</button>
      </div>
      {(G.visions||[]).length===0?<Empty icon="🌟" txt="Büyük hayallerini buraya yaz" />:
        <div style={{display:"flex",flexDirection:"column",gap:8}}>
          {(G.visions||[]).map((v,i)=>(
            <div key={v.id} style={{...S.visionCard}}>
              <div style={{fontSize:9,color:"#2a2a2a",marginBottom:4}}>#{i+1} · {v.date}</div>
              <div style={{fontSize:13,color:"#ddd",lineHeight:1.6}}>{v.text}</div>
              <button onClick={()=>upd(s=>({visions:s.visions.filter(x=>x.id!==v.id)}))} style={{position:"absolute",top:8,right:10,background:"none",border:"none",color:"#222",cursor:"pointer",fontSize:13}}>✕</button>
            </div>
          ))}
        </div>
      }
    </div>
  );
}

// ─── PROFILE ──────────────────────────────────────────────────────────────────
function Profile({ G, level, upd, toast, setModal, save }) {
  const [confirm,setConfirm]=useState(false);
  return (
    <div>
      <div style={{...S.card,flexDirection:"column",textAlign:"center",gap:4,marginBottom:12}}>
        <div style={{fontSize:42,margin:"6px 0"}}>{G.hero.name[0].toUpperCase()}</div>
        <div style={{fontWeight:800,fontSize:18,color:"#eee"}}>{G.hero.name}</div>
        <div style={{color:"#f1c40f",fontWeight:700,marginBottom:8}}>Seviye {level}</div>
        <div style={{display:"flex",flexWrap:"wrap",gap:12,justifyContent:"center"}}>
          {[["XP",G.xp],["Coin",G.coins],["Streak",`${G.streak}g`],["Max",`${G.maxStreak}g`],["Görev",G.totalDone],["Engel",G.milestonesCleared]].map(([l,v])=>(
            <div key={l} style={{textAlign:"center"}}>
              <div style={{fontWeight:700,color:"#f1c40f",fontSize:16}}>{v}</div>
              <div style={{fontSize:9,color:"#333",letterSpacing:1}}>{l}</div>
            </div>
          ))}
        </div>
      </div>

      <SecTitle>🏆 Rozetler</SecTitle>
      <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:6,marginBottom:14}}>
        {BADGES.map(b=>{
          const ok=G.earnedBadges.includes(b.id);
          return <div key={b.id} style={{...S.card,flexDirection:"column",textAlign:"center",padding:"8px 4px",opacity:ok?1:.2}} title={b.desc}>
            <div style={{fontSize:22}}>{b.icon}</div>
            <div style={{fontSize:9,color:"#ccc",marginTop:2,fontWeight:600}}>{b.name}</div>
          </div>;
        })}
      </div>

      <button style={{...S.btnSm,width:"100%",marginBottom:8}} onClick={()=>setModal("settings")}>⚙️ Ayarlar (Game Master)</button>

      <div style={{textAlign:"center"}}>
        {!confirm
          ? <button style={{...S.btnSm,background:"#110505",color:"#e74c3c",borderColor:"#e74c3c22"}} onClick={()=>setConfirm(true)}>🔄 Sıfırla</button>
          : <div><div style={{color:"#e74c3c",marginBottom:8,fontSize:12}}>Emin misin? Tüm veri silinir!</div>
              <button style={{...S.btnPri,background:"#e74c3c",width:"auto",marginRight:8}} onClick={()=>{ const fresh={...DEFAULTS,hero:null}; upd(fresh); save(fresh); setConfirm(false); }}>Evet</button>
              <button style={S.btnSm} onClick={()=>setConfirm(false)}>İptal</button>
            </div>
        }
      </div>
    </div>
  );
}

// ─── MODALS ───────────────────────────────────────────────────────────────────
function HabitModal({ onClose, upd, toast }) {
  const [f,setF]=useState({name:"",taskType:"GOOD_HABIT",skillId:"focus",difficulty:"medium"});
  return (
    <Modal onClose={onClose} title="Yeni Alışkanlık">
      <Fld label="Ad"><input style={S.inp} placeholder="örn: 30 dk. meditasyon" value={f.name} onChange={e=>setF({...f,name:e.target.value})} /></Fld>
      <Fld label="Tür">
        <div style={{display:"flex",gap:5}}>
          {[["GOOD_HABIT","✅ İyi","#2ecc71"],["BAD_HABIT","💔 Kötü","#e74c3c"]].map(([v,l,c])=>(
            <button key={v} onClick={()=>setF({...f,taskType:v})} style={{...S.tagBtn,...(f.taskType===v?{borderColor:c,color:c,background:`${c}22`}:{}),flex:1,padding:"8px 0",fontSize:12}}>{l}</button>
          ))}
        </div>
      </Fld>
      <Fld label="Yetenek">
        <select style={S.inp} value={f.skillId} onChange={e=>setF({...f,skillId:e.target.value})}>
          {SKILLS.map(sk=><option key={sk.id} value={sk.id}>{sk.icon} {sk.name}</option>)}
        </select>
      </Fld>
      <Fld label="Zorluk">
        <div style={{display:"flex",gap:5}}>
          {Object.entries(DIFF).map(([k,d])=>(
            <button key={k} onClick={()=>setF({...f,difficulty:k})}
              style={{...S.tagBtn,...(f.difficulty===k?{borderColor:"#f1c40f",color:"#f1c40f",background:"#f1c40f22"}:{}),flex:1,padding:"6px 0",fontSize:10}}>
              {d.label}<br/><span style={{fontSize:8}}>{d.xp}XP</span>
            </button>
          ))}
        </div>
      </Fld>
      <button style={S.btnPri} disabled={!f.name.trim()} onClick={()=>{ upd(s=>({habits:[...(s.habits||[]),{...f,id:Date.now().toString()}]})); toast("Eklendi 🎯","ok"); onClose(); }}>Ekle</button>
    </Modal>
  );
}

function ProjectModal({ onClose, upd, toast }) {
  const [f,setF]=useState({name:"",skillId:"focus",totalXp:200,totalCoins:80});
  return (
    <Modal onClose={onClose} title="Yeni Proje">
      <Fld label="Ad"><input style={S.inp} placeholder="örn: Kitap Yaz" value={f.name} onChange={e=>setF({...f,name:e.target.value})} /></Fld>
      <Fld label="Yetenek"><select style={S.inp} value={f.skillId} onChange={e=>setF({...f,skillId:e.target.value})}>{SKILLS.map(sk=><option key={sk.id} value={sk.id}>{sk.icon} {sk.name}</option>)}</select></Fld>
      <div style={{display:"flex",gap:8}}>
        <Fld label="XP Havuzu"><input style={S.inp} type="number" value={f.totalXp} onChange={e=>setF({...f,totalXp:+e.target.value||0})} /></Fld>
        <Fld label="Coin Havuzu"><input style={S.inp} type="number" value={f.totalCoins} onChange={e=>setF({...f,totalCoins:+e.target.value||0})} /></Fld>
      </div>
      <button style={S.btnPri} disabled={!f.name.trim()} onClick={()=>{ upd(s=>({projects:[...(s.projects||[]),{...f,id:Date.now().toString(),quests:[],earnedXp:0,earnedCoins:0}]})); toast("Proje eklendi 🗺️","ok"); onClose(); }}>Oluştur</button>
    </Modal>
  );
}

function MilestoneModal({ onClose, upd, toast }) {
  const [f,setF]=useState({name:"",skillId:"focus",maxHp:500,xpReward:300,coinReward:150,icon:"⚡"});
  const icons=["⚡","🎯","🔥","💡","🚧","🏔️","🌊","🕳️","📌","🧱"];
  return (
    <Modal onClose={onClose} title="Büyük Engel">
      <Fld label="Engel / Hedef Adı"><input style={S.inp} placeholder="örn: Erteleme Alışkanlığı" value={f.name} onChange={e=>setF({...f,name:e.target.value})} /></Fld>
      <Fld label="İkon"><div style={{display:"flex",gap:5,flexWrap:"wrap"}}>{icons.map(ic=><button key={ic} onClick={()=>setF({...f,icon:ic})} style={{...S.tagBtn,width:34,height:34,fontSize:16,...(f.icon===ic?{borderColor:"#f39c12",background:"#f39c1222"}:{})}}>{ic}</button>)}</div></Fld>
      <Fld label="Yetenek"><select style={S.inp} value={f.skillId} onChange={e=>setF({...f,skillId:e.target.value})}>{SKILLS.map(sk=><option key={sk.id} value={sk.id}>{sk.icon} {sk.name}</option>)}</select></Fld>
      <div style={{display:"flex",gap:6}}>
        <Fld label="Toplam HP"><input style={S.inp} type="number" value={f.maxHp} onChange={e=>setF({...f,maxHp:+e.target.value||100})} /></Fld>
        <Fld label="XP Ödülü"><input style={S.inp} type="number" value={f.xpReward} onChange={e=>setF({...f,xpReward:+e.target.value||100})} /></Fld>
        <Fld label="Coin"><input style={S.inp} type="number" value={f.coinReward} onChange={e=>setF({...f,coinReward:+e.target.value||50})} /></Fld>
      </div>
      <button style={S.btnPri} disabled={!f.name.trim()} onClick={()=>{ upd(s=>({milestones:[...(s.milestones||[]),{...f,id:Date.now().toString(),hp:f.maxHp,active:false,cleared:false}]})); toast("Engel eklendi ⚡","ok"); onClose(); }}>Ekle</button>
    </Modal>
  );
}

function SettingsModal({ G, onClose, upd, toast }) {
  const [s,setS]=useState(G.settings||{xpMultiplier:1,hpPenaltyRate:1,badHpPenalty:20});
  return (
    <Modal onClose={onClose} title="⚙️ Ayarlar">
      <Fld label="XP Çarpanı (0.5–3.0)"><input style={S.inp} type="number" step=".1" min=".5" max="3" value={s.xpMultiplier} onChange={e=>setS({...s,xpMultiplier:+e.target.value})} /></Fld>
      <Fld label="HP Ceza Oranı (0.5–2.0)"><input style={S.inp} type="number" step=".1" min=".5" max="2" value={s.hpPenaltyRate} onChange={e=>setS({...s,hpPenaltyRate:+e.target.value})} /></Fld>
      <Fld label="Kötü Alışkanlık HP Cezası"><input style={S.inp} type="number" step="5" min="5" max="50" value={s.badHpPenalty} onChange={e=>setS({...s,badHpPenalty:+e.target.value})} /></Fld>
      <button style={S.btnPri} onClick={()=>{ upd({settings:s}); toast("Kaydedildi ⚙️","ok"); onClose(); }}>Kaydet</button>
    </Modal>
  );
}

// ─── SHARED COMPONENTS ────────────────────────────────────────────────────────
function HabitCard({ item, done, onTap, bad, onDel }) {
  const sk=SKILLS.find(s=>s.id===item.skillId);
  const diff=DIFF[item.difficulty||"medium"];
  return (
    <div style={{...S.card,...(done?{borderColor:"#2ecc7122",background:"#07120a"}:{}),...(bad?{borderColor:"#e74c3c22"}:{})}}>
      <span style={{fontSize:18,width:22,textAlign:"center"}}>{sk?.icon||"⭐"}</span>
      <div style={{flex:1}}>
        <div style={{fontWeight:600,fontSize:13,color:done?"#2ecc71":bad?"#e74c3c":"#ddd",textDecoration:done?"line-through":"none"}}>{item.name}</div>
        <div style={{display:"flex",gap:4,marginTop:3,flexWrap:"wrap",alignItems:"center"}}>
          {sk&&<SkillTag sk={sk} small />}
          <span style={{fontSize:9,color:"#333"}}>{bad?`-${diff.xp}XP -HP`:`+${diff.xp}XP +${diff.coin}🪙`}</span>
        </div>
      </div>
      <button onClick={onTap} disabled={done&&!bad}
        style={{...S.checkBtn,...(done?{background:"#2ecc7122",borderColor:"#2ecc71",color:"#2ecc71"}:{}),...(bad?{borderColor:"#e74c3c",color:"#e74c3c"}:{})}}>
        {done?"✓":bad?"💔":"✓"}
      </button>
      {onDel&&<Xbtn onClick={onDel} />}
    </div>
  );
}

function SkillTag({ sk, small }) {
  return <span style={{background:`${sk.color}18`,color:sk.color,padding:small?"1px 5px":"2px 7px",borderRadius:4,fontSize:small?8:10,fontWeight:700,flexShrink:0}}>{sk.icon} {sk.short}</span>;
}

function Modal({ onClose, title, children }) {
  return (
    <div style={S.overlay} onClick={onClose}>
      <div style={S.mbox} onClick={e=>e.stopPropagation()}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:14}}>
          <span style={{fontWeight:700,color:"#ddd",fontSize:13}}>{title}</span>
          <button onClick={onClose} style={{background:"none",border:"none",color:"#444",cursor:"pointer",fontSize:22,lineHeight:1}}>×</button>
        </div>
        {children}
      </div>
    </div>
  );
}

function Toast({ msg, type }) {
  const c={ok:"#2ecc71",err:"#e74c3c",gold:"#f1c40f",info:"#3498db"}[type]||"#2ecc71";
  return <div style={{...S.toast,borderLeftColor:c}}>{msg}</div>;
}

function SecTitle({ children }) { return <div style={S.sec}>{children}</div>; }
function RowHead({ title, onAdd }) {
  return <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:6}}>
    <SecTitle>{title}</SecTitle>
    <button style={S.btnSm} onClick={onAdd}>+ Ekle</button>
  </div>;
}
function Pill({ icon, val, color="#f1c40f" }) {
  return <div style={{display:"flex",gap:3,alignItems:"center",fontSize:11,background:"#0e0e11",padding:"3px 8px",borderRadius:20}}>
    {icon} <span style={{fontWeight:700,color}}>{val}</span>
  </div>;
}
function MiniBar({ label, pct, color, right }) {
  return <div style={{display:"flex",alignItems:"center",gap:7,padding:"2px 0"}}>
    <span style={{fontSize:9,color:"#2a2a2a",width:74,flexShrink:0,letterSpacing:.3}}>{label}</span>
    <div style={{flex:1,height:4,background:"#111115",borderRadius:2,overflow:"hidden"}}>
      <div style={{height:"100%",width:`${pct}%`,background:color,borderRadius:2,transition:"width .4s"}} />
    </div>
    <span style={{fontSize:9,color:"#2a2a2a",width:52,textAlign:"right",flexShrink:0}}>{right}</span>
  </div>;
}
function Fld({ label, children }) { return <div style={{marginBottom:11}}><label style={S.lbl}>{label}</label>{children}</div>; }
function Empty({ icon, txt }) { return <div style={{textAlign:"center",padding:"20px 0",color:"#1e1e1e"}}><div style={{fontSize:28}}>{icon}</div><div style={{fontSize:11,marginTop:5}}>{txt}</div></div>; }
function Xbtn({ onClick }) { return <button onClick={onClick} style={{background:"none",border:"none",color:"#222",cursor:"pointer",fontSize:13,padding:"0 3px",flexShrink:0}}>✕</button>; }

// ─── STYLES ───────────────────────────────────────────────────────────────────
const S = {
  app:      { background:"#080809", minHeight:"100vh", color:"#ccc", fontFamily:"'DM Mono',monospace", maxWidth:480, margin:"0 auto", position:"relative" },
  redFlash: { position:"fixed", inset:0, background:"#e74c3c1a", pointerEvents:"none", zIndex:200, animation:"blink .5s ease" },
  spinner:  { width:20, height:20, border:"2px solid #1a1a1f", borderTop:"2px solid #f1c40f", borderRadius:"50%", margin:"14px auto 0", animation:"spin 1s linear infinite" },
  header:   { display:"flex", justifyContent:"space-between", alignItems:"center", padding:"10px 14px", background:"#0a0a0c", borderBottom:"1px solid #101014" },
  heroRow:  { display:"flex", gap:9, alignItems:"center" },
  avatar:   { width:33, height:33, borderRadius:"50%", background:"#f1c40f15", border:"1px solid #f1c40f2a", display:"flex", alignItems:"center", justifyContent:"center", fontWeight:800, color:"#f1c40f", fontSize:14 },
  heroName: { fontWeight:700, fontSize:14, color:"#ddd" },
  heroMeta: { fontSize:9, color:"#2a2a2a", letterSpacing:1 },
  barsWrap: { background:"#0a0a0c", padding:"5px 14px 8px", borderBottom:"1px solid #101014" },
  nav:      { display:"flex", background:"#0a0a0c", borderBottom:"1px solid #101014", position:"sticky", top:0, zIndex:50 },
  navBtn:   { flex:1, display:"flex", flexDirection:"column", alignItems:"center", gap:1, padding:"6px 1px", background:"none", border:"none", borderBottom:"2px solid transparent", color:"#252525", cursor:"pointer", fontFamily:"inherit", transition:"all .15s" },
  navActive:{ color:"#f1c40f", borderBottomColor:"#f1c40f" },
  main:     { padding:"12px 12px 60px" },
  sec:      { fontWeight:700, fontSize:9, color:"#252525", letterSpacing:3, textTransform:"uppercase", marginBottom:7, marginTop:14 },
  radarBox: { background:"#0a0a0c", border:"1px solid #101014", borderRadius:12, overflow:"hidden", marginBottom:4 },
  skillRow: { display:"flex", alignItems:"center", gap:5, padding:"2px 0" },
  list:     { display:"flex", flexDirection:"column", gap:5 },
  card:     { display:"flex", alignItems:"center", gap:9, background:"#0a0a0c", border:"1px solid #101014", borderRadius:11, padding:"9px 11px", transition:"all .15s" },
  checkBtn: { width:31, height:31, borderRadius:7, border:"1px solid #161618", background:"#0e0e11", cursor:"pointer", fontSize:13, display:"flex", alignItems:"center", justifyContent:"center", color:"#222", transition:"all .15s", flexShrink:0 },
  warnBox:  { background:"#110404", border:"1px solid #e74c3c2a", borderRadius:10, padding:"8px 12px", fontSize:11, color:"#e74c3c", marginBottom:10 },
  visionCard:{ position:"relative", background:"#0a0a0c", border:"1px solid #f1c40f15", borderRadius:12, padding:"12px 14px" },
  overlay:  { position:"fixed", inset:0, background:"#000000bb", display:"flex", alignItems:"flex-end", justifyContent:"center", zIndex:100 },
  mbox:     { background:"#0c0c0e", border:"1px solid #161618", borderRadius:"16px 16px 0 0", padding:"18px 14px 36px", width:"100%", maxWidth:480 },
  inp:      { width:"100%", background:"#0e0e11", border:"1px solid #161618", borderRadius:7, padding:"8px 10px", color:"#ddd", fontSize:12, fontFamily:"inherit", boxSizing:"border-box", outline:"none" },
  lbl:      { display:"block", fontSize:9, color:"#2a2a2a", marginBottom:4, letterSpacing:2, textTransform:"uppercase" },
  tagBtn:   { background:"#0e0e11", border:"1px solid #161618", borderRadius:7, color:"#3a3a3a", cursor:"pointer", fontFamily:"inherit", fontSize:11, textAlign:"center" },
  btnPri:   { width:"100%", background:"#f1c40f", color:"#000", border:"none", borderRadius:9, padding:"11px", fontSize:12, fontWeight:800, cursor:"pointer", fontFamily:"inherit", letterSpacing:1 },
  btnSm:    { background:"#0e0e11", border:"1px solid #161618", borderRadius:7, padding:"5px 11px", color:"#4a4a4a", cursor:"pointer", fontSize:11, fontFamily:"inherit", flexShrink:0 },
  toast:    { position:"fixed", top:12, left:"50%", transform:"translateX(-50%)", background:"#0c0c0e", border:"1px solid #161618", borderLeft:"3px solid #2ecc71", borderRadius:9, padding:"8px 14px", zIndex:999, fontSize:11, fontWeight:600, color:"#ddd", whiteSpace:"nowrap", boxShadow:"0 6px 20px #00000099", animation:"slideIn .25s ease" },
  setupWrap:{ background:"#080809", minHeight:"100vh", display:"flex", alignItems:"center", justifyContent:"center", padding:16 },
  setupCard:{ background:"#0a0a0c", border:"1px solid #101014", borderRadius:16, padding:26, width:"100%", maxWidth:360, textAlign:"center" },
  logo:     { fontSize:26, fontWeight:900, color:"#f1c40f", letterSpacing:5, marginBottom:3 },
  logoSub:  { color:"#1e1e1e", fontSize:10, letterSpacing:2, marginBottom:22 },
};

const CSS = `
@import url('https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&display=swap');
*{box-sizing:border-box;margin:0;padding:0}
body{background:#080809}
@keyframes slideIn{from{opacity:0;transform:translateX(-50%) translateY(-8px)}to{opacity:1;transform:translateX(-50%) translateY(0)}}
@keyframes blink{0%,100%{opacity:0}50%{opacity:1}}
@keyframes spin{to{transform:rotate(360deg)}}
input:focus,select:focus{border-color:#f1c40f!important;outline:none}
button:active{opacity:.7}
button:disabled{cursor:not-allowed;opacity:.3}
::-webkit-scrollbar{width:2px}::-webkit-scrollbar-thumb{background:#161618;border-radius:2px}
`;
