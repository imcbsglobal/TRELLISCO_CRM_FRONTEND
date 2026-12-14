import { useEffect, useRef, useState } from "react";
import { Headphones, Mic, MicOff, PhoneOff, Send, Sparkles, Square, Trash2, Volume2, VolumeX, X } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { askAssistantStream, speakText, warmAssistant } from "./reportsApi";
import "./ReportsAssistant.scss";

// CIRA AI: a general AI assistant (like ChatGPT / Gemini) that also knows the user's reports.
// Voice uses the browser's own speech features: SpeechRecognition (Chrome / Edge) to listen and speechSynthesis to talk.
// Answers stream in word by word and are spoken sentence by sentence while they arrive.
const SR = typeof window !== "undefined" ? window.SpeechRecognition || window.webkitSpeechRecognition : null;
const CAN_SPEAK = typeof window !== "undefined" && "speechSynthesis" in window;
const LANGS = [["en-IN", "English"], ["ml-IN", "മലയാളം"], ["hi-IN", "हिन्दी"]];
const KEY = "ra-ai-state";
const MAX_QUIET = 20; // live conversation ends after this many silent listening rounds (about 2-3 minutes)
const Wave = ({ size = 18 }) => ( // the "voice" waveform icon
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
    <path d="M4 10v4M8 6v12M12 3v18M16 7v10M20 10v4" />
  </svg>
);
const NAME = "CIRA AI"; // the assistant's name, shown in the button, header and messages
// Male / female voice. Browsers do not say which gender a voice has, so it is read from the voice name (Windows, Mac and
// Chrome voices). If the browser has no voice of the chosen gender for the language, the pitch is shifted instead.
const FEMALE_RE = /female|zira|hazel|susan|heera|kalpana|swara|neerja|sobhana|veena|lekha|soumya|samantha|karen|moira|tessa|fiona|victoria|allison|serena|kate|jenny|aria|emma|sonia|libby|natasha|clara|catherine|google us english|google हिन्दी|google हिंदी/i;
const MALE_RE = /\bmale\b|david|mark\b|james|ravi|hemant|madhur|prabhat|midhun|rishi|daniel|alex\b|fred\b|tom\b|guy\b|ryan|george|eric|liam|thomas|oliver|brian|andrew|christopher|roger|connor/i;
const kindOf = (v) => (FEMALE_RE.test(v.name) ? "f" : MALE_RE.test(v.name) ? "m" : null);
// Spoken welcome when a live voice conversation starts: a greeting for the time of day (the browser's clock), in the chosen language.
const GREET = {
  "en-IN": { morning: "Good morning", afternoon: "Good afternoon", evening: "Good evening", night: "Hello", line: "I am CIRA AI. How can I help you today?" },
  "ml-IN": { morning: "സുപ്രഭാതം", afternoon: "ശുഭ മധ്യാഹ്നം", evening: "ശുഭ സായാഹ്നം", night: "നമസ്കാരം", line: "ഞാൻ സിറ എഐ ആണ്. ഇന്ന് ഞാൻ എങ്ങനെ സഹായിക്കണം?" },
  "hi-IN": { morning: "सुप्रभात", afternoon: "शुभ दोपहर", evening: "शुभ संध्या", night: "नमस्ते", line: "मैं सिरा एआई हूँ। आज मैं आपकी कैसे मदद करूँ?" },
};
function greeting(lang) {
  const g = GREET[lang] || GREET["en-IN"];
  const h = new Date().getHours();
  const part = h >= 5 && h < 12 ? "morning" : h >= 12 && h < 17 ? "afternoon" : h >= 17 && h < 21 ? "evening" : "night";
  return `${g[part]}! ${g.line}`;
}
const SAMPLE = { "en-IN": "Hi, I am CIRA AI. How can I help you?", "ml-IN": "ഹായ്, ഞാൻ സിറ എഐ ആണ്. എങ്ങനെ സഹായിക്കണം?", "hi-IN": "नमस्ते, मैं सिरा एआई हूँ। मैं कैसे मदद करूँ?" };
function setVoice(u, lang, gender) {
  u.lang = lang;
  const norm = (x) => x.lang.replace("_", "-");
  const all = window.speechSynthesis.getVoices();
  const exact = all.filter((v) => norm(v) === lang);
  const pool = exact.length ? exact : all.filter((v) => norm(v).startsWith(lang.slice(0, 2)));
  const want = pool.filter((v) => kindOf(v) === gender).sort((a, b) => /natural|online/i.test(b.name) - /natural|online/i.test(a.name));
  const voice = want[0] || pool.find((v) => !kindOf(v)) || pool[0];
  if (voice) u.voice = voice;
  if (!want.length) u.pitch = gender === "m" ? 0.7 : 1.25; // no voice of that gender here: change the pitch instead
}

// Does this browser have a speech voice for the language? (An empty list means the voices have not loaded yet: assume yes.)
const hasVoice = (lang) => {
  if (!CAN_SPEAK) return false;
  const all = window.speechSynthesis.getVoices();
  return !all.length || all.some((v) => v.lang.replace("_", "-").toLowerCase().startsWith(lang.slice(0, 2).toLowerCase()));
};

const load = () => {
  try { return JSON.parse(sessionStorage.getItem(KEY)) || {}; } catch { return {}; }
};
// Like norm, but keeps Malayalam / Hindi letters. Used to spot the assistant's own voice coming back through the mic.
const normU = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();
const norm = (s) => s.toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
// Voice navigation: finds the CRM's own menu entries on the page (sidebar links and group buttons) so "open lead management"
// works for any menu without a hard-coded list. Links are clicked (the app's router handles them); a collapsed group is
// expanded and its sub-menus are read out.
const MENU_ROOT = "nav, aside:not(.ra-ai), [class*='sidebar'], [class*='sidenav'], [class*='side-nav'], [class*='menu']";
const STOP = new Set(["the", "a", "an", "and", "of", "to", "my", "me", "please", "page", "menu", "tab", "section", "screen", "module", "option", "item", "button"]);
const words = (x) => normU(x).split(" ").filter((w) => w && !STOP.has(w)).map((w) => (w.length > 3 ? w.replace(/s$/, "") : w)); // "targets" = "target"
function menuItems() {
  const seen = new Set();
  const out = [];
  document.querySelectorAll(MENU_ROOT).forEach((root) => {
    if (root.closest(".ra-ai, .ra-ai-fab")) return;
    root.querySelectorAll("a[href], button, [role='menuitem'], [role='button']").forEach((el) => {
      if (seen.has(el) || el.closest(".ra-ai, .ra-ai-fab")) return;
      seen.add(el);
      if (el.tagName === "A") {
        const h = el.getAttribute("href") || "";
        if (!h.startsWith("/") && !h.startsWith(window.location.origin)) return;
      }
      const label = (el.getAttribute("aria-label") || el.innerText || el.textContent || "").replace(/\s+/g, " ").trim();
      if (!label || label.length > 48) return;
      out.push({ el, label, isLink: el.tagName === "A", w: words(label) });
    });
  });
  return out;
}
// Best match of a spoken phrase among { label, w, isLink } entries.
function rank(list, phrase, minScore = 60) {
  const W = words(phrase);
  if (!W.length) return null;
  let best = null;
  list.forEach((it) => {
    const L = it.w;
    if (!L.length) return;
    let score = 0;
    if (W.join(" ") === L.join(" ")) score = 100;
    else if (W.every((w) => L.includes(w))) score = 80 - (L.length - W.length);
    else if (L.every((l) => W.includes(l)) && W.length <= L.length + 1) score = 60;
    if (it.isLink) score += 1;
    if (score >= minScore && (!best || score > best.score)) best = { ...it, score };
  });
  return best;
}
const findMenu = (phrase, minScore = 60) => rank(menuItems(), phrase, minScore);
// The sub-menus of a menu group (the links inside it), each with its element so it can be clicked once chosen.
function subItems(el) {
  const ctl = el.getAttribute("aria-controls");
  const box = (ctl && document.getElementById(ctl)) || el.closest("li") || el.parentElement;
  const seen = new Set();
  const out = [];
  (box ? [...box.querySelectorAll("a[href]")] : []).forEach((a) => {
    if (a === el || el.contains(a)) return;
    const label = (a.innerText || a.textContent || "").replace(/\s+/g, " ").trim();
    if (!label || label.length > 48 || seen.has(label.toLowerCase())) return;
    seen.add(label.toLowerCase());
    out.push({ el: a, label, isLink: true, w: words(label) });
  });
  return out;
}
const ORDINALS = { first: 0, "1st": 0, second: 1, "2nd": 1, third: 2, "3rd": 2, fourth: 3, "4th": 3, fifth: 4, "5th": 4, last: -1 };
// How long to wait after the last heard word before the sentence counts as finished. A sentence that trails off
// ("open the...") gets longer, so the assistant never jumps in while the person is still thinking.
const DANGLING = /\b(open|go|to|the|a|an|and|or|of|my|me|in|for|on|please|then|show|take|with|that|which|is|um|uh)$/;
const hold = (t) => (DANGLING.test(normU(t)) ? 3000 : 1800);

// Text as it should be read aloud: no markdown marks, bullets or code.
const spoken = (t) => t.replace(/```[\s\S]*?```/g, " ").replace(/[*`#]/g, "").replace(/^\s*[-•]\s+/gm, "")
  .replace(/^\s*(\d+)[.)]\s+/gm, "$1. ").replace(/\n+/g, ". ");

// ---------------------------------------------------------------- light markdown (bold, code, lists), no HTML injection
const inline = (text) => text.split(/(\*\*[^*\n]+\*\*|`[^`\n]+`)/g).map((p, i) => {
  if (p.length > 4 && p.startsWith("**") && p.endsWith("**")) return <strong key={i}>{p.slice(2, -2)}</strong>;
  if (p.length > 2 && p.startsWith("`") && p.endsWith("`")) return <code key={i}>{p.slice(1, -1)}</code>;
  return p;
});

function Rich({ text }) {
  const lines = text.split("\n");
  const out = [];
  let i = 0;
  let k = 0;
  const bullet = /^\s*[-*•]\s+/;
  const numbered = /^\s*\d+[.)]\s+/;
  while (i < lines.length) {
    const line = lines[i];
    if (/^```/.test(line)) {
      const code = [];
      i += 1;
      while (i < lines.length && !/^```/.test(lines[i])) { code.push(lines[i]); i += 1; }
      i += 1;
      out.push(<pre key={k++}><code>{code.join("\n")}</code></pre>);
    } else if (bullet.test(line) || numbered.test(line)) {
      const re = bullet.test(line) ? bullet : numbered;
      const items = [];
      while (i < lines.length && re.test(lines[i])) { items.push(lines[i].replace(re, "")); i += 1; }
      const li = items.map((t, j) => <li key={j}>{inline(t)}</li>);
      out.push(re === bullet ? <ul key={k++}>{li}</ul> : <ol key={k++}>{li}</ol>);
    } else if (!line.trim()) {
      i += 1;
    } else {
      const h = line.match(/^#{1,4}\s+(.*)$/);
      out.push(<p key={k++}>{h ? <strong>{inline(h[1])}</strong> : inline(line)}</p>);
      i += 1;
    }
  }
  return <>{out}</>;
}

// Starter questions per screen. Anything not listed uses "default".
const STARTERS = {
  dashboard: ["Give me an overall summary of performance", "What are the biggest risks right now?", "Help me write a follow-up message to a lead"],
  analysis: ["Explain the risks in simple words", "Which finding is most urgent and why?", "What is going well?"],
  leads: ["Summarise these leads", "What stands out in this report?"],
  "lead-sources": ["Which source works best?", "Which source should we cut back?"],
  "lead-conversion": ["How is conversion doing?", "What could improve conversion?"],
  "lost-leads": ["Why are we losing leads?", "What is the top loss reason?"],
  employees: ["Who is performing best?", "Who needs support?"],
  employee: ["Summarise this employee's performance", "Are they on track for their targets?"],
  teams: ["Which team converts best?", "Which team needs attention?"],
  projects: ["Which project is performing best?", "Which projects need attention?"],
  activities: ["Summarise activity completion", "Who has the most pending activities?"],
  "user-activity": ["What has the team been doing in the system?", "Anything unusual in this log?"],
  custom: ["Explain what this custom report shows", "What stands out in these numbers?"],
  targets: ["Which targets are at risk?", "Summarise target achievement"],
  "follow-ups": ["How many follow-ups are overdue and who owns them?", "Summarise follow-up completion"],
  default: ["Summarise this report", "What stands out here?", "Show me the details of the Teams report"],
};

// category "app" = any CRM page outside Reports. `where` names that page; `starters` replaces the default starter questions.
export default function ReportsAssistant({ category, id, params, where, starters: given, reports = [], onOpen }) {
  const saved = useRef(load()).current;
  const [open, setOpen] = useState(!!saved.open);
  const [messages, setMessages] = useState(() => (saved.messages || []).filter((m) => m.content));
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [hearing, setHearing] = useState(false);
  const [muted, setMuted] = useState(false);
  const [readAloud, setReadAloud] = useState(saved.readAloud ?? true); // "speak answers to voice questions"
  const [handsFree, setHandsFree] = useState(!!saved.handsFree);
  const [cutIn, setCutIn] = useState(() => localStorage.getItem("ra-ai-cutin") === "1"); // interrupt while it talks: headphones only
  const [lang, setLang] = useState(() => localStorage.getItem("ra-ai-lang") || "en-IN");
  const [gender, setGender] = useState(() => localStorage.getItem("ra-ai-gender") || "f"); // spoken voice: f = female, m = male
  const navigate = useNavigate();
  const pending = useRef(null); // { label, subs, until, voice }: a menu whose sub-menu we asked about, waiting for the answer
  const end = useRef(null);
  const box = useRef(null);
  const rec = useRef(null);
  const abort = useRef(null);
  const silences = useRef(0);
  const lastReply = useRef(""); // what the assistant said last, to ignore its own voice if the mic hears it
  const startFails = useRef(0);
  const audio = useRef(null); // MP3 being played when the server speaks for us
  const tts = useRef({ buf: "", pending: 0, ended: true, dead: true });
  // Latest values for callbacks fired by the speech APIs (they outlive a render).
  const live = useRef({});
  live.current = { handsFree, readAloud, lang, gender, muted, cutIn, send: null, handle: null };

  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [messages, open]);
  useEffect(() => { if (open && !listening) box.current?.focus(); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    try {
      const keep = messages.filter((m) => !m.streaming && m.content).slice(-20);
      sessionStorage.setItem(KEY, JSON.stringify({ open, handsFree, readAloud, messages: keep }));
    } catch { /* storage blocked */ }
  }, [open, handsFree, readAloud, messages]);
  useEffect(() => { try { localStorage.setItem("ra-ai-lang", lang); } catch { /* storage blocked */ } }, [lang]);
  useEffect(() => { try { localStorage.setItem("ra-ai-gender", gender); } catch { /* storage blocked */ } }, [gender]);
  useEffect(() => { try { localStorage.setItem("ra-ai-cutin", cutIn ? "1" : "0"); } catch { /* storage blocked */ } }, [cutIn]);

  // ---------------------------------------------------------------- speaking (sentence by sentence)
  const stopAudio = () => {
    const a = audio.current;
    audio.current = null;
    if (a) { a.pause(); a.onended?.(); }
  };
  const stopSpeaking = () => {
    stopAudio();
    if (CAN_SPEAK) window.speechSynthesis.cancel();
    tts.current.dead = true;
    setSpeaking(false);
  };
  const finishSpeech = (s) => {
    if (tts.current !== s || s.dead) return;
    setSpeaking(false);
    if (live.current.handsFree || pending.current?.voice) setTimeout(() => listen(), 600); // short pause so the end of its voice is not picked up
  };
  const startSpeech = () => {
    stopAudio();
    if (CAN_SPEAK) window.speechSynthesis.cancel();
    tts.current = { buf: "", pending: 0, ended: false, dead: false, said: false };
  };
  // The browser has no voice for this language (Malayalam on Chrome): fetch each sentence as MP3 from the server.
  // Sentences are requested at once but played in order.
  const speakRemote = (s, clean) => {
    s.pending += 1;
    s.said = true;
    if (live.current.handsFree && !live.current.cutIn) abortListening();
    const lang = live.current.lang;
    const fetched = speakText(clean, lang).catch((e) => { if (tts.current === s && !s.dead) setError(e.message); return null; });
    const play = (blob) => new Promise((resolve) => {
      const url = URL.createObjectURL(blob);
      const a = new Audio(url);
      const end = () => { URL.revokeObjectURL(url); if (audio.current === a) audio.current = null; resolve(); };
      a.onended = end;
      a.onerror = end;
      a.onplay = () => { if (tts.current === s && !s.dead) setSpeaking(true); };
      audio.current = a;
      a.play().catch(end);
    });
    s.chain = (s.chain || Promise.resolve())
      .then(async () => { const blob = await fetched; if (blob && !s.dead) await play(blob); })
      .finally(() => { s.pending -= 1; if (s.ended && s.pending === 0) finishSpeech(s); });
  };
  const speakPiece = (s, piece) => {
    const clean = spoken(piece).trim();
    if (!clean) return;
    if (!hasVoice(live.current.lang)) { speakRemote(s, clean); return; } // no voice in this browser: the server speaks
    const u = new SpeechSynthesisUtterance(clean);
    setVoice(u, live.current.lang, live.current.gender);
    s.pending += 1;
    s.said = true;
    u.onstart = () => { if (tts.current === s && !s.dead) setSpeaking(true); };
    const done = () => { s.pending -= 1; if (s.ended && s.pending === 0) finishSpeech(s); };
    u.onend = done;
    u.onerror = done;
    if (live.current.handsFree && !live.current.cutIn) abortListening(); // the mic must be closed while it talks, or it hears itself
    window.speechSynthesis.speak(u);
  };
  const feedSpeech = (chunk) => {
    const s = tts.current;
    if (s.dead || s.ended) return;
    s.buf += chunk;
    const re = /[.!?।]+["')\]]*\s|\n/g;
    let m;
    let cut = 0;
    // Speak whole sentences as soon as they are complete. The first piece can be short (12 characters) so talking starts
    // sooner; later ones need ~25 so "1." is not read alone.
    while ((m = re.exec(s.buf)) !== null) {
      const stop = m.index + m[0].length;
      if (stop - cut >= (s.said ? 25 : 12)) { speakPiece(s, s.buf.slice(cut, stop)); cut = stop; }
    }
    s.buf = s.buf.slice(cut);
  };
  const endSpeech = () => {
    const s = tts.current;
    if (s.dead || s.ended) return;
    if (s.buf.trim()) speakPiece(s, s.buf);
    s.buf = "";
    s.ended = true;
    if (s.pending === 0) finishSpeech(s);
  };

  // ---------------------------------------------------------------- listening
  const abortListening = () => {
    const r = rec.current;
    rec.current = null;
    setListening(false);
    setHearing(false);
    try { r?.abort(); } catch { /* already stopped */ }
  };
  // Is this text the assistant's own voice coming back through the microphone? (needs 3+ words, so short answers pass)
  const echo = (t) => {
    const n = normU(t);
    const words = n.split(" ");
    const reply = normU(lastReply.current);
    if (words.length < 3 || !reply) return false;
    const bag = new Set(reply.split(" "));
    return reply.includes(n) || words.filter((w) => bag.has(w)).length / words.length >= 0.8;
  };
  // True while the assistant is still writing or speaking.
  const playing = () => !!abort.current || (!tts.current.dead && (tts.current.pending > 0 || !tts.current.ended));
  // listen(true) is "barge-in": the mic stays open while the assistant talks, and the first words you say cut it off.
  function listen(barge = false) {
    if (!SR || rec.current || live.current.muted) return;
    if (!barge) stopSpeaking();
    if (pending.current) pending.current.until = Date.now() + 90000; // the menu question stays open while we wait
    const r = new SR();
    r.lang = live.current.lang;
    r.interimResults = true;
    r.continuous = true; // the browser must not end the turn at the first short pause: our own timer below decides
    let finalText = "";
    let pause = null; // the turn ends only after a quiet gap that follows the last word (longer if the sentence sounds unfinished)
    const interrupt = () => {
      if (!barge) return;
      barge = false;
      abort.current?.abort();
      stopSpeaking();
      setListening(true);
    };
    r.onresult = (e) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i += 1) {
        const t = e.results[i][0].transcript;
        if (e.results[i].isFinal) finalText += t; else interim += t;
      }
      const heard = (finalText + interim).trim();
      if (heard.length >= 3 && !echo(heard)) interrupt();
      setText(heard);
      clearTimeout(pause);
      if (heard && !barge) pause = setTimeout(() => { try { r.stop(); } catch { /* ended */ } }, hold(heard)); // new words cancel this timer
    };
    r.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        setError("Microphone access is blocked. Allow it from the lock icon in the address bar.");
        setHandsFree(false);
      } else if (e.error === "network") {
        setError("Voice input needs an internet connection.");
        setHandsFree(false);
      } else if (e.error === "audio-capture") {
        setError("No microphone was found. Plug one in or pick it in your system sound settings, then try again.");
        setHandsFree(false);
      } else if (e.error === "no-speech") {
        if (!live.current.handsFree) setError("I did not hear anything. Check that the right microphone is selected, then tap the mic and speak.");
      } else if (e.error !== "aborted") {
        setError(`Voice input problem: ${e.error}`);
      }
    };
    r.onaudiostart = () => setHearing(true); // the microphone is open and receiving sound
    r.onspeechstart = () => setError("");
    r.onend = () => {
      clearTimeout(pause);
      if (rec.current !== r) return; // stopped on purpose
      rec.current = null;
      setListening(false);
      setHearing(false);
      const said = finalText.trim();
      if (said) {
        silences.current = 0;
        startFails.current = 0;
        setText("");
        live.current.handle?.(said);
      } else if (live.current.handsFree) {
        if (tts.current.pending > 0 && !live.current.cutIn) return; // it is talking: finishSpeech opens the mic afterwards
        const busyNow = playing(); // quiet rounds while the assistant talks do not count towards the timeout
        if (!busyNow) silences.current += 1;
        if (silences.current < MAX_QUIET) setTimeout(() => listen(busyNow), 250);
        else { // nobody has spoken for a while: close the microphone instead of leaving it open
          setHandsFree(false);
          setError("Live conversation paused because it was quiet. Tap the blue voice button to start again.");
        }
      }
    };
    rec.current = r;
    if (!barge) setError("");
    setListening(!barge);
    try {
      r.start();
    } catch {
      rec.current = null;
      setListening(false);
      startFails.current += 1;
      if (live.current.handsFree && startFails.current < 5) setTimeout(() => listen(), 600);
    }
  }

  // ---------------------------------------------------------------- sending and commands
  const say = (content) => { // an assistant-style line produced locally (voice commands)
    setMessages((m) => [...m, { role: "assistant", content }]);
    lastReply.current = content;
    if (live.current.readAloud || live.current.handsFree) { startSpeech(); feedSpeech(`${content} `); endSpeech(); }
  };
  // Reads out the sub-menus of a menu and waits for the answer (see the "pending" check in runCommand).
  const askSub = (item, subs, viaVoice) => {
    if (item.el.getAttribute("aria-expanded") === "false") item.el.click(); // show the group on screen too
    pending.current = { label: item.label, subs, until: Date.now() + 90000, voice: viaVoice };
    say(`${item.label} has ${subs.map((x) => x.label).join(", ")}. Which one should I open?`);
  };
  const closePanel = () => {
    pending.current = null;
    abort.current?.abort();
    abortListening();
    stopSpeaking();
    setHandsFree(false);
    setOpen(false);
  };
  const runCommand = (said, viaVoice = false) => {
    const s = norm(said);
    if (/^(stop|stop talking|be quiet|quiet|silence)$/.test(s)) {
      abort.current?.abort();
      stopSpeaking();
      if (live.current.handsFree) setTimeout(() => listen(), 300);
      return true;
    }
    if (/^(clear|clear chat|reset|start over|new chat)$/.test(s)) { setMessages([]); return true; }
    if (/^(end conversation|end call|stop listening|end live|end voice chat)$/.test(s)) { endLive(); return true; }
    if (/^(close|close assistant|hide|goodbye|bye|that is all|that s all)$/.test(s)) { closePanel(); return true; }
    const asUser = () => setMessages((x) => [...x, { role: "user", content: said }]);
    // The answer to "which sub-menu?" is checked first, so "leads" means the sub-menu just offered and not the Leads report.
    if (pending.current && Date.now() > pending.current.until) pending.current = null;
    if (pending.current) {
      const group = pending.current;
      if (/^(cancel|never mind|nevermind|none|no|nothing|leave it|forget it)$/.test(s)) {
        asUser(); pending.current = null; say("Okay, I will leave it there."); return true;
      }
      const ord = s.match(/\b(first|1st|second|2nd|third|3rd|fourth|4th|fifth|5th|last)\b/) || (s.split(" ").length <= 3 ? s.match(/\b([1-9])\b/) : null);
      let pick = null;
      if (ord) {
        const n = ORDINALS[ord[1]] ?? Number(ord[1]) - 1;
        pick = group.subs[n < 0 ? group.subs.length + n : n];
      }
      if (!pick) pick = rank(group.subs, s.replace(/^(?:please\s+)?(?:open|go to|goto|take me to|switch to|navigate to|visit|launch|click|select|choose)\s+(?:the\s+)?/, ""), 60);
      if (pick) { asUser(); pending.current = null; say(`Opening ${pick.label}.`); pick.el.click(); return true; }
      const verb = /^(open|go to|goto|take me to|switch to|navigate to|visit|launch|click|show)\b/.test(s);
      if (!verb && s.split(" ").length <= 4) { // a short answer that matches nothing: ask again, do not guess
        asUser(); say(`I could not find that in ${group.label}. You can say ${group.subs.map((x) => x.label).join(", ")}, or say cancel.`); return true;
      }
      pending.current = null; // something else entirely: carry on normally
    }
    // back / forward / home
    if (/^(go back|back|previous page|go to previous page|take me back|navigate back|return|go to the previous page)$/.test(s)) {
      asUser();
      if (window.history.length > 1) { say("Going back."); navigate(-1); } else say("There is no earlier page to go back to.");
      return true;
    }
    if (/^(go forward|forward|next page|navigate forward)$/.test(s)) { asUser(); say("Going forward."); navigate(1); return true; }
    if (/^(go home|home|go to home|open home|home page|go to dashboard|open dashboard|dashboard|main dashboard|go to the dashboard)$/.test(s)) {
      asUser(); say("Opening the dashboard."); navigate("/dashboard"); return true;
    }
    const m = s.match(/^(?:open|go to|goto|show me|show|take me to|switch to|navigate to|visit)\s+(?:the\s+)?(.+?)(?:\s+report)?$/);
    if (m && onOpen) {
      const want = m[1];
      const hit = reports.find((r) => r.available && (norm(r.title) === want || norm(r.slug) === want
        || (want.length >= 4 && norm(r.title).includes(want))));
      if (hit) {
        asUser();
        say(`Opening ${hit.title}.`);
        onOpen(hit.slug);
        return true;
      }
    }
    // "what menus do you have?"
    if (s.split(" ").length <= 8 && /^(what|which|list|show|tell)\b.*\b(menus|sections|modules)\b/.test(s)) {
      const labels = [...new Set(menuItems().map((x) => x.label))].slice(0, 12);
      asUser();
      say(labels.length ? `I can open ${labels.join(", ")}. Which one?` : "I could not find any menus on this page.");
      return true;
    }
    // any other menu of the CRM (sidebar items and their sub-menus)
    const mv = s.match(/^(?:open|go to|goto|take me to|switch to|navigate to|visit|launch|click)\s+(?:the\s+)?(.+)$/);
    if (mv) {
      const item = findMenu(mv[1], 60);
      if (item) {
        asUser();
        const subs = subItems(item.el);
        // a group, or anything the person called a "menu": ask which sub-menu instead of guessing
        if (subs.length && (!item.isLink || /\bmenus?\b/.test(mv[1]))) { askSub(item, subs, viaVoice); return true; }
        if (item.isLink) { say(`Opening ${item.label}.`); item.el.click(); return true; }
        item.el.click(); // collapsed group: expand it, then read the sub-menus
        setTimeout(() => {
          const found = subItems(item.el);
          if (found.length) askSub(item, found, viaVoice); else say(`Opened ${item.label}.`);
        }, 400);
        return true;
      }
    }
    return false;
  };
  const handle = (said, viaVoice = true) => {
    if (viaVoice && live.current.handsFree && echo(said)) { setTimeout(() => listen(playing()), 300); return; } // its own voice
    if (!runCommand(said, viaVoice)) live.current.send(said, viaVoice);
  };
  live.current.handle = handle;

  async function send(raw, viaVoice = false) {
    const message = raw.trim();
    if (!message || busy) return;
    const history = messages.filter((m) => !m.streaming && m.content).slice(-20).map(({ role, content }) => ({ role, content }));
    setMessages((m) => [...m, { role: "user", content: message }, { role: "assistant", content: "", streaming: true }]);
    setText("");
    setError("");
    setBusy(true);
    // Typed question: text only. Voice question (mic or live conversation): text and a spoken answer.
    const wantVoice = live.current.handsFree || (viaVoice && live.current.readAloud);
    if (wantVoice) startSpeech(); else stopSpeaking();
    if (live.current.handsFree) setTimeout(() => listen(true), 150); // keep the mic open so you can cut in
    const ctl = new AbortController();
    abort.current = ctl;
    let acc = "";
    let screen = "";
    const show = (patch) => setMessages((m) => { const c = m.slice(); c[c.length - 1] = { role: "assistant", ...patch }; return c; });
    try {
      // The screen being viewed (report, filters) travels with every question, so answers follow the user around.
      await askAssistantStream({
        category, id, filters: params, where, message, history, signal: ctl.signal, voice: wantVoice, replyLang: live.current.lang,
        live: live.current.handsFree,
        onMeta: (meta) => { screen = meta.screen || ""; },
        onText: (t) => { acc += t; lastReply.current = acc; show({ content: acc, streaming: true }); if (wantVoice) feedSpeech(t); },
      });
      if (acc.trim()) show({ content: acc, screen }); else setMessages((m) => m.slice(0, -1));
      if (wantVoice) endSpeech();
    } catch (e) {
      if (e.name === "AbortError") { // the user pressed Stop: keep what has arrived
        if (acc.trim()) show({ content: acc, screen }); else setMessages((m) => m.slice(0, -1));
        stopSpeaking();
        if (live.current.handsFree) setTimeout(() => listen(), 300);
      } else {
        if (acc.trim()) show({ content: acc, screen }); else setMessages((m) => m.slice(0, -1));
        setError(e.message);
        setHandsFree(false);
        abortListening();
        stopSpeaking();
      }
    } finally {
      abort.current = null;
      setBusy(false);
    }
  }
  live.current.send = send;

  // ---------------------------------------------------------------- toggles and lifecycle
  const toggleMic = () => {
    if (listening) { try { rec.current?.stop(); } catch { /* already stopped */ } return; } // stop() still sends what was heard
    listen();
  };
  function endLive() {
    live.current.handsFree = false;
    live.current.muted = false;
    setHandsFree(false);
    setMuted(false);
    abort.current?.abort();
    abortListening();
    stopSpeaking();
  }
  const toggleMute = () => {
    if (muted) {
      live.current.muted = false;
      setMuted(false);
      silences.current = 0;
      listen();
    } else {
      live.current.muted = true;
      setMuted(true);
      abortListening();
    }
  };
  // Tap the orb: interrupt CIRA while it talks or writes, or start listening again.
  const orbTap = () => {
    if (speaking) { stopSpeaking(); setTimeout(() => listen(), 150); }
    else if (busy) abort.current?.abort();
    else if (muted) toggleMute();
    else if (!listening) { silences.current = 0; listen(); }
  };
  const toggleHandsFree = () => {
    if (handsFree) {
      endLive();
    } else {
      live.current.handsFree = true; // listen() reads this right away, before the next render
      live.current.muted = false;
      setMuted(false);
      startFails.current = 0;
      silences.current = 0;
      setHandsFree(true);
      warmAssistant({ category, id, filters: params, where }).catch(() => {}); // builds the context while the first question is spoken
      // Welcome the user first; the microphone opens by itself when the greeting has been spoken.
      say(greeting(live.current.lang));
    }
  };
  const toggleRead = () => {
    if (readAloud) stopSpeaking();
    setReadAloud(!readAloud);
  };
  // Resume the voice chat after a spoken "open <report>" moved to another page.
  useEffect(() => {
    if (saved.open && saved.handsFree && SR) {
      const t = setTimeout(() => listen(), 700);
      return () => clearTimeout(t);
    }
    return undefined;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => {
    try { rec.current?.abort(); } catch { /* ignore */ }
    rec.current = null;
    abort.current?.abort();
    audio.current?.pause();
    if (CAN_SPEAK) window.speechSynthesis.cancel();
  }, []);

  if (!open) {
    return (
      <button type="button" className="ra-ai-fab" onClick={() => setOpen(true)} aria-label={`Open ${NAME}, the AI assistant`}>
        <span className="ra-ai-fab-tip">Ask {NAME}</span>
        <span className="ra-ai-fab-stage">
          <span className="ra-ai-fab-hi" aria-hidden="true">Hi! Need a hand?</span>
          <span className="ra-fab-orb" aria-hidden="true">
            <span className="ra-fab-disc">
              <i className="ra-fab-wave w1" /><i className="ra-fab-wave w2" /><i className="ra-fab-wave w3" /><i className="ra-fab-wave w4" />
              <span className="ra-fab-name">CIRA</span>
            </span>
          </span>
        </span>
      </button>
    );
  }
  const starters = given || STARTERS[category] || STARTERS.default;
  const status = listening ? (hearing ? "Listening… speak now" : "Starting the microphone… allow access if asked")
    : speaking ? "Speaking…" : busy ? "Writing…" : handsFree ? "Voice chat on" : "";
  const phase = muted ? "muted" : listening ? "listening" : speaking ? "speaking" : busy ? "thinking" : "idle";
  const phaseLabel = { muted: "Mic muted", listening: "Listening…", speaking: "Speaking…", thinking: "Thinking…", idle: "Live conversation" }[phase];
  const phaseHint = { muted: "Tap to unmute", listening: "Take your time, I will wait until you finish", speaking: "Tap to interrupt me", thinking: "Tap to cancel", idle: "Tap to talk" }[phase];
  const lastAnswer = ([...messages].reverse().find((m) => m.role === "assistant")?.content || "").replace(/[*_`#>|]/g, "").replace(/\s+/g, " ").trim();
  const caption = listening && text ? text : (speaking || phase === "thinking") && lastAnswer ? (lastAnswer.length > 170 ? `…${lastAnswer.slice(-170)}` : lastAnswer) : phaseHint;
  const changeGender = (g) => { // switch voice and play a short sample (not during a live conversation: the mic would hear it)
    setGender(g);
    live.current.gender = g;
    if (!CAN_SPEAK || live.current.handsFree || !hasVoice(lang)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(SAMPLE[lang] || SAMPLE["en-IN"]);
    setVoice(u, lang, g);
    window.speechSynthesis.speak(u);
  };
  const submit = () => { if (listening) abortListening(); send(text); };
  return (
    <aside className={`ra-ai${listening || speaking || busy ? " is-active" : ""}${handsFree ? " is-voice" : ""}`} role="dialog" aria-label={`${NAME}, AI assistant`} onKeyDown={(e) => e.key === "Escape" && closePanel()}>
      <header className="ra-ai-head">
        <strong><Sparkles size={16} aria-hidden="true" /> {NAME}<small className="ra-ai-sub">AI assistant</small></strong>
        <span className="ra-ai-tools">
          {SR && (
            <select className="ra-ai-lang" value={lang} onChange={(e) => { abortListening(); setLang(e.target.value); }} aria-label="Voice language">
              {LANGS.map(([code, name]) => <option key={code} value={code}>{name}</option>)}
            </select>
          )}
          {CAN_SPEAK && (
            <select className="ra-ai-lang" value={gender} onChange={(e) => changeGender(e.target.value)} aria-label="Assistant voice: female or male" title="Voice of the spoken answers">
              <option value="f">Female</option>
              <option value="m">Male</option>
            </select>
          )}
          {CAN_SPEAK && (
            <button type="button" className={`ra-ai-icon${readAloud ? " is-on" : ""}`} onClick={toggleRead} aria-pressed={readAloud}
              aria-label="Speak answers to voice questions" title={readAloud ? "Voice questions get a spoken answer too: on" : "Spoken answers: off (voice questions get text only)"}>
              {readAloud ? <Volume2 size={16} /> : <VolumeX size={16} />}
            </button>
          )}
          {messages.length > 0 && (
            <button type="button" className="ra-ai-icon" onClick={() => { abort.current?.abort(); setMessages([]); setError(""); stopSpeaking(); }} aria-label="Clear conversation" title="New chat"><Trash2 size={16} /></button>
          )}
          <button type="button" className="ra-ai-icon" onClick={closePanel} aria-label="Close the assistant"><X size={18} /></button>
        </span>
      </header>
      <div className="ra-ai-body" aria-live="polite">
        {messages.length === 0 && (
          <div className="ra-ai-intro">
            <p>Hi, I am {NAME}. Ask me about your CRM (leads, targets, follow-ups, teams, employees), the report you have open, or anything else. I can pull up the details of any section you are allowed to see: explain a topic, draft a message, plan your day or brainstorm ideas. For your CRM figures I only see what you are allowed to see, with the filters you have applied.</p>
            {SR ? (
              <p>Tap the mic for one question, or the blue voice button for a live conversation where we just talk back and forth (use headphones so I do not hear myself). To interrupt me while I talk, put on headphones and turn on the headphones button in the live bar. Say "open leads report" to move around, "stop" to interrupt me, or "end conversation" to finish.</p>
            ) : (
              <p>Voice input needs Chrome or Edge. You can still type your questions.</p>
            )}
            {SR && <p>Voice commands: say "open lead management menu" (any menu) and I will read out its sub-menus and ask which one to open. Then just say the name, or "first", "second", "last". Also: "what menus do you have", "open leads report", "go back", "go to dashboard", "stop" or "end conversation". I wait until you have finished speaking before I act.</p>}
            <div className="ra-ai-chips">
              {starters.map((s) => <button key={s} type="button" className="ra-ai-chip" onClick={() => send(s)}>{s}</button>)}
            </div>
          </div>
        )}
        {messages.map((m, i) => (
          <div key={i} className={`ra-ai-msg ${m.role}${m.streaming ? " is-streaming" : ""}`}>
            {m.role === "user" ? m.content
              : m.content ? <Rich text={m.content} /> : <span className="ra-muted">Thinking…</span>}
            {m.role === "assistant" && m.screen && <small>Based on: {m.screen}</small>}
          </div>
        ))}
        {error && <div className="ra-ai-error" role="alert">{error}</div>}
        <div ref={end} />
      </div>
      {handsFree ? (
        <div className={`ra-ai-stage is-${phase}`} role="status">
          <div className="ra-ai-stage-main">
            <button type="button" className="ra-ring" onClick={orbTap} aria-label={phaseHint}>
              <i className="ra-ring-wave" aria-hidden="true" /><i className="ra-ring-wave w2" aria-hidden="true" /><i className="ra-ring-wave w3" aria-hidden="true" />
              <span className="ra-ring-core" aria-hidden="true" />
              <span className="ra-ring-name">CIRA<small>AI</small></span>
            </button>
            <div className="ra-ai-stage-text">
              <strong className="ra-ai-stage-label">{phaseLabel}</strong>
              <p className="ra-ai-caption">{caption}</p>
            </div>
          </div>
          <div className="ra-ai-live-actions">
            <button type="button" className={`ra-ai-live-btn${cutIn ? " is-on" : ""}`} onClick={() => setCutIn(!cutIn)} aria-pressed={cutIn} aria-label="Cut in while I talk" title={cutIn ? "Cut-in on: you can interrupt me (headphones only)" : "Cut-in off: I finish before listening"}>
              <Headphones size={16} />
            </button>
            <button type="button" className={`ra-ai-live-btn${muted ? " is-on" : ""}`} onClick={toggleMute} aria-pressed={muted} aria-label={muted ? "Unmute microphone" : "Mute microphone"} title={muted ? "Unmute" : "Mute"}>
              {muted ? <MicOff size={16} /> : <Mic size={16} />}
            </button>
            <button type="button" className="ra-ai-live-btn end" onClick={endLive} aria-label="End live conversation" title="End"><PhoneOff size={16} /> End</button>
          </div>
        </div>
      ) : (
        <>
        {status && (
          <div className="ra-ai-status" role="status">
            <span>{status}</span>
            {busy && <button type="button" className="ra-link" onClick={() => abort.current?.abort()}><Square size={12} aria-hidden="true" /> Stop</button>}
            {!busy && speaking && <button type="button" className="ra-link" onClick={stopSpeaking}><Square size={12} aria-hidden="true" /> Stop</button>}
          </div>
        )}
        <form className="ra-ai-form" onSubmit={(e) => { e.preventDefault(); submit(); }}>
          {SR && (
            <button type="button" className={`cd-btn ghost ra-ai-mic${listening ? " is-listening" : ""}`} onClick={toggleMic} disabled={busy}
              aria-pressed={listening} aria-label={listening ? "Stop listening" : "Speak your question"} title={listening ? "Stop and send" : "Speak your question"}>
              <Mic size={16} aria-hidden="true" />
            </button>
          )}
          <textarea ref={box} className="cd-in" rows={2} value={text} maxLength={1000} placeholder={listening ? "Listening…" : `Ask ${NAME} anything…`} aria-label="Your question"
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submit(); } }} />
          {text.trim() || !SR ? (
            <button type="submit" className="cd-btn" disabled={busy || !text.trim()} aria-label="Send"><Send size={16} aria-hidden="true" /></button>
          ) : (
            <button type="button" className="ra-ai-voice" data-tip="Start Voice" onClick={toggleHandsFree} disabled={busy} aria-label="Start voice conversation"><Wave /></button>
          )}
        </form>
        </>
      )}
      <p className="ra-ai-foot">{NAME} can make mistakes. Check important figures in the report.{SR ? " Voice input is processed by your browser's speech service." : ""}</p>
    </aside>
  );
}