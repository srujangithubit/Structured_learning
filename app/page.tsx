"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowDownRight, ArrowRight, ArrowUpRight, Bell, BookOpen, BrainCircuit,
  CalendarDays, Check, CheckCircle2, ChevronDown, CircleHelp, Clock3,
  Compass, Flame, GraduationCap, LayoutDashboard, ListChecks, LockKeyhole,
  MoreHorizontal, Play, Plus, Search, Settings2, Sparkles, Target, Trophy,
  Youtube, Zap,
} from "lucide-react";
import { initialModules, weeklyActivity, type LearningModule } from "@/lib/course-data";

const MAX_TRANSCRIPT_CHARS = 60_000;

function normalizeTranscript(raw: string, extension: string): string {
  let text = raw.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  if (extension === "srt" || extension === "vtt") {
    text = text
      .replace(/^WEBVTT[^\n]*\n?/i, "")
      .replace(/^NOTE(?:[ \t].*)?$/gim, "")
      .replace(/^\s*\d+\s*$/gm, "")
      .replace(/^\s*(?:\d{1,2}:)?\d{2}:\d{2}[.,]\d{3}\s+-->\s+(?:\d{1,2}:)?\d{2}:\d{2}[.,]\d{3}.*$/gm, "")
      .replace(/<[^>]+>/g, "");
  }
  return text.replace(/\n{3,}/g, "\n\n").trim();
}

const navItems = [
  { label: "Overview", icon: LayoutDashboard },
  { label: "My roadmap", icon: Compass },
  { label: "Learning space", icon: BookOpen },
  { label: "Assessments", icon: ListChecks },
];

export default function Home() {
  const [modules, setModules] = useState<LearningModule[]>(initialModules);
  const [activeNav, setActiveNav] = useState("Overview");
  const [showImport, setShowImport] = useState(false);
  const [playlistUrl, setPlaylistUrl] = useState("");
  const [notice, setNotice] = useState("");
  const [expanded, setExpanded] = useState("02");
  const [isImporting, setIsImporting] = useState(false);
  const [importedPlaylist, setImportedPlaylist] = useState<{ title: string; channelTitle: string; videos: number; duration: number } | null>(null);
  const [selectedLessonId, setSelectedLessonId] = useState<string>("");
  const [lessonNotes, setLessonNotes] = useState<Record<string, string>>({});
  const [transcripts, setTranscripts] = useState<Record<string, string>>({});
  const [tutorQuestion, setTutorQuestion] = useState("");
  const [tutorAnswer, setTutorAnswer] = useState<Record<string, string>>({});
  const [isTutorLoading, setIsTutorLoading] = useState(false);
  const [isStudyGuideLoading, setIsStudyGuideLoading] = useState(false);
  const [studyGuides, setStudyGuides] = useState<Record<string, { summary: string; concepts: { name: string; explanation: string }[]; takeaways: string[]; revisionNotes: string[] }>>({});
  const [workspaceDataLoaded, setWorkspaceDataLoaded] = useState(false);
  const [transcriptNotice, setTranscriptNotice] = useState("");
  const [conceptRoadmap, setConceptRoadmap] = useState<{ orderedLessons: { lessonId: string; title: string; concepts: string[]; prerequisites: string[] }[]; warnings: string[] } | null>(null);
  const [isConceptRoadmapLoading, setIsConceptRoadmapLoading] = useState(false);
  const [showConceptGraph, setShowConceptGraph] = useState(true);

  const allLessons = modules.flatMap((module) => module.lessons);
  const completed = allLessons.filter((lesson) => lesson.done).length;
  const progress = Math.round((completed / allLessons.length) * 100);
  const currentModule = modules.find((module) => module.status === "current") ?? modules[0];
  const todayTasks = currentModule.lessons.filter((lesson) => !lesson.done).slice(0, 2);

  useEffect(() => {
    const saved = window.localStorage.getItem("learnos-progress-v1");
    if (saved) {
      try { setModules(JSON.parse(saved) as LearningModule[]); } catch { window.localStorage.removeItem("learnos-progress-v1"); }
    }
  }, []);

  useEffect(() => {
    window.localStorage.setItem("learnos-progress-v1", JSON.stringify(modules));
  }, [modules]);

  useEffect(() => {
    try {
      const savedTranscripts = window.localStorage.getItem("learnos-transcripts-v1");
      const savedGuides = window.localStorage.getItem("learnos-study-guides-v1");
      const savedNotes = window.localStorage.getItem("learnos-notes-v1");
      const savedConceptRoadmap = window.localStorage.getItem("learnos-concept-roadmap-v1");
      if (savedTranscripts) setTranscripts(JSON.parse(savedTranscripts));
      if (savedGuides) setStudyGuides(JSON.parse(savedGuides));
      if (savedNotes) setLessonNotes(JSON.parse(savedNotes));
      if (savedConceptRoadmap) setConceptRoadmap(JSON.parse(savedConceptRoadmap));
    } catch {
      setTranscriptNotice("Some saved lesson data could not be read. You can re-import your transcript.");
    } finally {
      setWorkspaceDataLoaded(true);
    }
  }, []);

  useEffect(() => {
    if (!workspaceDataLoaded) return;
    try {
      window.localStorage.setItem("learnos-transcripts-v1", JSON.stringify(transcripts));
      window.localStorage.setItem("learnos-study-guides-v1", JSON.stringify(studyGuides));
      window.localStorage.setItem("learnos-notes-v1", JSON.stringify(lessonNotes));
      if (conceptRoadmap) window.localStorage.setItem("learnos-concept-roadmap-v1", JSON.stringify(conceptRoadmap));
      else window.localStorage.removeItem("learnos-concept-roadmap-v1");
    } catch {
      setTranscriptNotice("Browser storage is full. Remove a large transcript or clear old study guides.");
    }
  }, [workspaceDataLoaded, transcripts, studyGuides, lessonNotes, conceptRoadmap]);

  const handleTranscriptFile = async (file?: File) => {
    if (!file || !selectedEntry) return;
    const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
    if (!["txt", "srt", "vtt"].includes(extension)) {
      setTranscriptNotice("Please choose a .txt, .srt, or .vtt transcript file.");
      return;
    }
    if (file.size > 500_000) {
      setTranscriptNotice("Transcript file is too large. Keep it under 500 KB.");
      return;
    }
    try {
      const raw = await file.text();
      const normalized = normalizeTranscript(raw, extension);
      if (!normalized) throw new Error("No readable transcript text was found in that file.");
      if (normalized.length > MAX_TRANSCRIPT_CHARS) throw new Error("Transcript text exceeds the 60,000 character AI limit.");
      setTranscripts((current) => ({ ...current, [selectedEntry.lesson.id]: normalized }));
      setTranscriptNotice(`Loaded ${file.name} for “${selectedEntry.lesson.title}”.`);
    } catch (error) {
      setTranscriptNotice(error instanceof Error ? error.message : "Could not read transcript file.");
    }
  };

  const lessonEntries = modules.flatMap((module) => module.lessons.map((lesson) => ({ module, lesson })));
  const selectedEntry = lessonEntries.find((entry) => entry.lesson.id === selectedLessonId) ?? lessonEntries[0];
  const selectedIndex = selectedEntry ? lessonEntries.findIndex((entry) => entry.lesson.id === selectedEntry.lesson.id) : -1;
  const selectedVideoId = selectedEntry?.lesson.id.startsWith("youtube-") ? selectedEntry.lesson.id.slice("youtube-".length) : null;

  const openLesson = (lessonId: string) => {
    setSelectedLessonId(lessonId);
    setActiveNav("Learning space");
  };

  const moveLesson = (direction: -1 | 1) => {
    const next = lessonEntries[selectedIndex + direction];
    if (next) setSelectedLessonId(next.lesson.id);
  };

  const toggleLesson = (moduleId: string, lessonId: string) => {
    setModules((current) => current.map((module) => ({
      ...module,
      lessons: module.lessons.map((lesson) => lesson.id === lessonId ? { ...lesson, done: !lesson.done } : lesson),
    })));
  };

  const handleImport = async () => {
    if (!playlistUrl.trim()) {
      setNotice("Paste a YouTube video or playlist link to continue.");
      return;
    }
    setIsImporting(true);
    setNotice("");
    try {
      const response = await fetch("/api/playlist/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ playlistUrl }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Playlist import failed.");

      const roadmapResponse = await fetch("/api/roadmap/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ playlistTitle: data.playlist.title, videos: data.videos }),
      });
      const roadmap = await roadmapResponse.json();
      if (!roadmapResponse.ok) throw new Error(roadmap.error ?? "Playlist imported, but roadmap generation failed.");

      setModules(roadmap.modules as LearningModule[]);
      setSelectedLessonId(roadmap.modules[0]?.lessons[0]?.id ?? "");
      setExpanded(roadmap.modules[0]?.id ?? "");
      setImportedPlaylist({
        title: data.playlist.title,
        channelTitle: data.playlist.channelTitle,
        videos: data.videos.length,
        duration: data.totalDurationSeconds,
      });
      setNotice(`Your “${data.playlist.title}” learning path is ready with ${data.videos.length} lesson(s). It is currently organized using video metadata.`);
      setActiveNav("My roadmap");
      setShowImport(false);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Unable to import playlist.");
    } finally {
      setIsImporting(false);
    }
  };

  const askTutor = async () => {
    if (!selectedEntry) return;
    const transcript = transcripts[selectedEntry.lesson.id]?.trim() ?? "";
    const question = tutorQuestion.trim();
    if (!transcript) { setTutorAnswer((current) => ({ ...current, [selectedEntry.lesson.id]: "Add a transcript below first. Use a transcript you own or are authorized to use." })); return; }
    if (!question) return;
    setIsTutorLoading(true);
    try {
      const response = await fetch("/api/ai/lesson", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ transcript, question, lessonTitle: selectedEntry.lesson.title }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Tutor request failed.");
      setTutorAnswer((current) => ({ ...current, [selectedEntry.lesson.id]: data.answer }));
    } catch (error) {
      setTutorAnswer((current) => ({ ...current, [selectedEntry.lesson.id]: error instanceof Error ? error.message : "Tutor request failed." }));
    } finally {
      setIsTutorLoading(false);
    }
  };

  const generateStudyGuide = async () => {
    if (!selectedEntry) return;
    const transcript = transcripts[selectedEntry.lesson.id]?.trim() ?? "";
    if (!transcript) {
      setTutorAnswer((current) => ({ ...current, [selectedEntry.lesson.id]: "Add an authorized transcript above before generating a study guide." }));
      return;
    }
    setIsStudyGuideLoading(true);
    try {
      const response = await fetch("/api/ai/study-guide", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ transcript, lessonTitle: selectedEntry.lesson.title }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Study guide generation failed.");
      setStudyGuides((current) => ({ ...current, [selectedEntry.lesson.id]: data.studyGuide }));
    } catch (error) {
      setTutorAnswer((current) => ({ ...current, [selectedEntry.lesson.id]: error instanceof Error ? error.message : "Study guide generation failed." }));
    } finally {
      setIsStudyGuideLoading(false);
    }
  };

  const generateConceptRoadmap = async () => {
    const lessonsWithTranscripts = lessonEntries
      .filter(({ lesson }) => (transcripts[lesson.id] ?? "").trim().length > 0)
      .slice(0, 25)
      .map(({ lesson }) => ({ id: lesson.id, title: lesson.title, transcript: transcripts[lesson.id] }));
    if (lessonsWithTranscripts.length < 2) {
      setTranscriptNotice("Upload transcripts for at least two lessons to build a concept-based roadmap.");
      return;
    }
    setIsConceptRoadmapLoading(true);
    setTranscriptNotice("");
    try {
      const response = await fetch("/api/ai/concept-roadmap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lessons: lessonsWithTranscripts }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Concept roadmap generation failed.");
      setConceptRoadmap(data.roadmap);
      setTranscriptNotice("Concept-based roadmap generated from your uploaded lesson transcripts.");
    } catch (error) {
      setTranscriptNotice(error instanceof Error ? error.message : "Concept roadmap generation failed.");
    } finally {
      setIsConceptRoadmapLoading(false);
    }
  };

  const greeting = useMemo(() => {
    const hour = new Date().getHours();
    return hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  }, []);

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#" aria-label="LearnOS home">
          <span className="brand-mark"><BrainCircuit size={21} strokeWidth={2.2} /></span>
          <span>learn<span className="brand-accent">os</span><small>YOUR LEARNING OS</small></span>
        </a>

        <div className="workspace-switcher">
          <div className="workspace-avatar">S</div>
          <div><strong>Personal space</strong><span>Free workspace</span></div>
          <ChevronDown size={15} />
        </div>

        <div className="nav-label">WORKSPACE</div>
        <nav className="main-nav" aria-label="Main navigation">
          {navItems.map(({ label, icon: Icon }) => (
            <button key={label} className={activeNav === label ? "nav-item active" : "nav-item"} onClick={() => setActiveNav(label)}>
              <Icon size={17} /><span>{label}</span>{label === "My roadmap" && <span className="nav-count">1</span>}
            </button>
          ))}
        </nav>

        <div className="nav-label library-label">YOUR LEARNING</div>
        <button className="course-mini active-course" onClick={() => setActiveNav("Overview")}>
          <span className="course-dot purple" /><span>Machine Learning</span><MoreHorizontal size={16} />
        </button>
        <button className="course-mini" onClick={() => setShowImport(true)}>
          <span className="course-dot green" /><span>Add a learning path</span><Plus size={15} />
        </button>

        <div className="sidebar-bottom">
          <div className="streak-card">
            <div className="streak-icon"><Flame size={17} fill="currentColor" /></div>
            <div><strong>4 day streak</strong><span>You&apos;re building a habit!</span></div>
            <span className="streak-spark">✦</span>
          </div>
          <button className="nav-item"><Settings2 size={17} /><span>Settings</span></button>
          <div className="profile-row">
            <div className="profile-avatar">SJ</div>
            <div><strong>Your learning space</strong><span>Free plan</span></div>
            <MoreHorizontal size={17} />
          </div>
        </div>
      </aside>

      <section className="main-area">
        <header className="topbar">
          <div className="breadcrumb"><span>Workspace</span><span className="crumb-slash">/</span><strong>{activeNav}</strong></div>
          <div className="top-actions">
            <div className="search-box"><Search size={15} /><span>Search anything</span><kbd>⌘ K</kbd></div>
            <button className="icon-button" aria-label="Notifications"><Bell size={18} /><i /></button>
            <div className="top-avatar">SJ</div>
          </div>
        </header>

        <div className="content-wrap">
          {activeNav === "Overview" ? <>
          <div className="welcome-row">
            <div>
              <div className="eyebrow"><span className="live-dot" /> YOUR PERSONAL LEARNING SPACE</div>
              <h1>{greeting}, Srujan <span className="wave">✳</span></h1>
              <p className="welcome-subtitle">Small steps every day. Big skills over time.</p>
            </div>
            <button className="primary-button" onClick={() => setShowImport(true)}><Plus size={17} /> New learning path</button>
          </div>

          {notice && <div className="notice"><Sparkles size={16} />{notice}<button onClick={() => setNotice("")}>Dismiss</button></div>}

          {importedPlaylist && <section className="imported-banner"><div className="imported-icon"><Youtube size={18} /></div><div><span className="section-kicker">LATEST YOUTUBE IMPORT</span><strong>{importedPlaylist.title}</strong><small>{importedPlaylist.channelTitle} · {importedPlaylist.videos} videos · {Math.round(importedPlaylist.duration / 60)} min of indexed video metadata</small></div><span className="imported-ready"><CheckCircle2 size={14} /> Imported</span></section>}

          <section className="hero-grid">
            <div className="focus-card">
              <div className="focus-topline"><span className="focus-tag"><span /> CURRENT FOCUS</span><button aria-label="More focus options"><MoreHorizontal size={19} /></button></div>
              <div className="focus-body">
                <div className="focus-copy">
                  <div className="course-kicker">YOUR ACTIVE LEARNING PATH</div>
                  <h2>Machine<br />Learning<span className="title-period">.</span></h2>
                  <p>From foundational concepts to building models that solve real problems.</p>
                  <div className="focus-meta"><span><BookOpen size={14} /> 5 modules</span><span><Clock3 size={14} /> 26h 55m total</span><span><Target size={14} /> Intermediate goal</span></div>
                  <button className="focus-cta" onClick={() => setActiveNav("Learning space")}>Continue learning <ArrowRight size={16} /></button>
                </div>
                <div className="orbit-art" aria-hidden="true">
                  <div className="orbit orbit-one" /><div className="orbit orbit-two" /><div className="orbit orbit-three" />
                  <div className="orbit-core"><BrainCircuit size={38} /></div>
                  <span className="orbit-chip chip-one">ML</span><span className="orbit-chip chip-two">01</span><span className="orbit-chip chip-three">✳</span>
                </div>
              </div>
              <div className="focus-footer"><span>YOUR JOURNEY</span><div className="focus-progress"><i style={{ width: progress + "%" }} /></div><strong>{progress}%</strong><span className="footer-separator" /><span>EST. FINISH</span><strong>Jan 24</strong></div>
            </div>

            <div className="today-card">
              <div className="card-heading"><div><span className="section-kicker">YOUR DAILY PLAN</span><h3>Today&apos;s focus</h3></div><span className="date-pill"><CalendarDays size={13} /> DAY 08</span></div>
              <div className="today-progress"><div className="today-progress-track"><i style={{ width: (todayTasks.length === 0 ? 100 : todayTasks.filter((task) => task.done).length / todayTasks.length * 100) + "%" }} /></div><span>{todayTasks.filter((task) => task.done).length}/{todayTasks.length} done</span></div>
              <div className="task-list">
                {todayTasks.length ? todayTasks.map((task) => (
                  <button className={task.done ? "task-row task-done" : "task-row"} key={task.id} onClick={() => toggleLesson(currentModule.id, task.id)}>
                    <span className="task-check">{task.done && <Check size={13} />}</span>
                    <span className="task-info"><strong>{task.title}</strong><small>{task.kind === "watch" ? "Watch & understand" : "Hands-on practice"} · {task.duration}</small></span>
                    <ArrowRight size={15} />
                  </button>
                )) : <div className="empty-tasks">You&apos;re all caught up. Nice work!</div>}
              </div>
              <button className="view-plan" onClick={() => setActiveNav("My roadmap")}>View full daily plan <ArrowRight size={15} /></button>
            </div>
          </section>

          <section className="stats-grid">
            <div className="stat-card"><div className="stat-icon violet"><BookOpen size={17} /></div><span className="stat-label">LEARNING PROGRESS</span><div className="stat-value">{progress}<small>%</small></div><div className="stat-foot"><span className="positive"><ArrowUpRight size={13} /> 8.4%</span> vs. last week</div><div className="stat-line"><i style={{ width: progress + "%" }} /></div></div>
            <div className="stat-card"><div className="stat-icon orange"><Clock3 size={17} /></div><span className="stat-label">TIME INVESTED</span><div className="stat-value">12<small>h</small> 40<small>m</small></div><div className="stat-foot"><span className="positive"><ArrowUpRight size={13} /> 2h 10m</span> this week</div><div className="mini-bars">{weeklyActivity.map((height, i) => <i key={i} style={{ height: height + "%" }} />)}</div></div>
            <div className="stat-card"><div className="stat-icon green"><Target size={17} /></div><span className="stat-label">CONCEPTS MASTERED</span><div className="stat-value">18<small>/ 42</small></div><div className="stat-foot"><span className="positive">+5 concepts</span> this week</div><div className="stat-line green-line"><i style={{ width: "43%" }} /></div></div>
            <div className="stat-card"><div className="stat-icon pink"><Flame size={17} /></div><span className="stat-label">CURRENT STREAK</span><div className="stat-value">4<small> days</small></div><div className="stat-foot"><span className="positive">Personal best: 9</span></div><div className="streak-dots"><i /><i /><i /><i className="today-dot" /><i /><i /><i /></div></div>
          </section>

          <section className="lower-grid">
            <div className="roadmap-card">
              <div className="section-heading"><div><span className="section-kicker">THE BIG PICTURE</span><h3>Your learning roadmap</h3><p>A clear path from curious to confident.</p></div><button className="text-button" onClick={() => setActiveNav("My roadmap")}>Explore roadmap <ArrowUpRight size={15} /></button></div>
              <div className="roadmap-list">
                {modules.map((module, index) => {
                  const doneCount = module.lessons.filter((lesson) => lesson.done).length;
                  const isExpanded = expanded === module.id;
                  return <div className={"roadmap-module " + module.status} key={module.id}>
                    <button className="module-main" onClick={() => setExpanded(isExpanded ? "" : module.id)}>
                      <span className="module-marker">{module.status === "completed" ? <Check size={15} /> : module.status === "current" ? <span className="marker-current" /> : <LockKeyhole size={13} />}</span>
                      <span className="module-copy"><strong>{module.title}</strong><small>{module.subtitle}</small></span>
                      <span className="module-meta">{doneCount}/{module.lessons.length} lessons <i /> {module.duration}</span>
                      <ChevronDown size={16} className={isExpanded ? "chevron rotated" : "chevron"} />
                    </button>
                    {isExpanded && <div className="module-lessons">{module.lessons.map((lesson) => <button key={lesson.id} className="lesson-row" onClick={() => openLesson(lesson.id)}><span className={lesson.done ? "lesson-status checked" : "lesson-status"}>{lesson.done && <Check size={11} />}</span><span>{lesson.title}</span><small>{lesson.duration}</small><span className={"lesson-type " + lesson.kind}>{lesson.kind}</span></button>)}</div>}
                  </div>;
                })}
              </div>
            </div>

            <div className="side-column">
              <div className="velocity-card">
                <div className="section-heading compact"><div><span className="section-kicker">YOUR CONSISTENCY</span><h3>Learning rhythm</h3></div><button className="more-button"><MoreHorizontal size={18} /></button></div>
                <div className="rhythm-summary"><strong>6.4 <small>hrs</small></strong><span><span className="positive"><ArrowUpRight size={13} /> 12%</span> this week</span></div>
                <div className="chart-area"><div className="chart-guides"><i>3h</i><i>2h</i><i>1h</i><i>0</i></div><div className="chart-bars">{weeklyActivity.map((height, i) => <div className="chart-column" key={i}><div className="chart-bar-wrap"><i className={i === 5 ? "chart-bar highlighted" : "chart-bar"} style={{ height: height + "%" }} /></div><span>{["M", "T", "W", "T", "F", "S", "S"][i]}</span></div>)}</div></div>
                <div className="chart-caption"><span><i /> Study time</span><span>Last 7 days</span></div>
              </div>
              <div className="insight-card"><div className="insight-icon"><Sparkles size={17} /></div><div><span className="section-kicker">A LITTLE INSIGHT</span><h4>You&apos;re finding your rhythm.</h4><p>You complete practice tasks faster when you study in the morning. Keep that momentum going.</p><button onClick={() => setNotice("Insight details will become personalized as your learning history grows.")}>See learning insights <ArrowRight size={13} /></button></div></div>
            </div>
          </section>

          <footer className="footer-note"><span>Made for curious minds.</span><span><span className="footer-spark">✳</span> Keep showing up. It adds up.</span></footer>
          </> : <section className="roadmap-card" style={{ marginTop: 28, padding: 28 }}>
            <div className="section-heading"><div><span className="section-kicker">LEARNOS WORKSPACE</span><h3>{activeNav}</h3><p>{activeNav === "My roadmap" ? "Your modules, milestones and lesson progress in one place." : activeNav === "Learning space" ? "Pick up where you left off and work through your lessons." : "Review your learning progress and check your understanding."}</p></div></div>
            {activeNav === "Learning space" ? <div className="learning-workspace">
              {selectedEntry ? <>
                <div className="learning-player-card">
                  <div className="learning-player">
                    {selectedVideoId ? <iframe src={`https://www.youtube-nocookie.com/embed/${selectedVideoId}`} title={selectedEntry.lesson.title} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen /> : <div className="player-placeholder"><Play size={30} /><strong>Video player</strong><span>This demo lesson does not have a linked YouTube video yet.</span></div>}
                  </div>
                  <div className="learning-player-info"><div><span className="section-kicker">{selectedEntry.module.title}</span><h2>{selectedEntry.lesson.title}</h2><p>{selectedEntry.lesson.duration} · {selectedEntry.lesson.kind === "watch" ? "Video lesson" : "Practice lesson"}</p></div><button className={selectedEntry.lesson.done ? "lesson-complete completed-button" : "lesson-complete"} onClick={() => toggleLesson(selectedEntry.module.id, selectedEntry.lesson.id)}>{selectedEntry.lesson.done ? <><CheckCircle2 size={15} /> Completed</> : <><Check size={15} /> Mark complete</>}</button></div>
                  <div className="lesson-navigation"><button onClick={() => moveLesson(-1)} disabled={selectedIndex <= 0}>← Previous lesson</button><span>Lesson {selectedIndex + 1} of {lessonEntries.length}</span><button onClick={() => moveLesson(1)} disabled={selectedIndex >= lessonEntries.length - 1}>Next lesson →</button></div>
                </div>
                <aside className="lesson-notes-card"><span className="section-kicker">YOUR PERSONAL NOTES</span><h3>Capture what you learn</h3><p>Notes are saved automatically in this browser for this lesson.</p><textarea value={lessonNotes[selectedEntry.lesson.id] ?? ""} onChange={(event) => setLessonNotes((current) => ({ ...current, [selectedEntry.lesson.id]: event.target.value }))} placeholder="Write key ideas, questions, examples, or things to revisit…" /><div className="notes-footer"><span><CheckCircle2 size={13} /> Auto-saved locally</span><span>{(lessonNotes[selectedEntry.lesson.id] ?? "").trim().split(/\\s+/).filter(Boolean).length} words</span></div>
                  <div className="tutor-panel">
                    <span className="section-kicker">LOCAL AI TUTOR</span><h3>Ask about this lesson</h3>
                    <p>Paste an authorized transcript (SRT, VTT or plain text) to ground answers in the lesson.</p>
                    <div className="transcript-upload-row">
                      <label className="transcript-upload-button" htmlFor="lesson-transcript-file">Upload transcript</label>
                      <input id="lesson-transcript-file" className="transcript-file-input" type="file" accept=".txt,.srt,.vtt,text/plain,text/vtt,application/x-subrip" onChange={(event) => { void handleTranscriptFile(event.target.files?.[0]); event.currentTarget.value = ""; }} />
                      <span className="transcript-file-hint">TXT · SRT · VTT · max 500 KB</span>
                    </div>
                    {transcriptNotice && <div className="transcript-notice" role="status">{transcriptNotice}</div>}
                    <textarea aria-label="Lesson transcript" value={transcripts[selectedEntry.lesson.id] ?? ""} onChange={(event) => setTranscripts((current) => ({ ...current, [selectedEntry.lesson.id]: event.target.value }))} placeholder="Paste lesson transcript here…" />
                    <button className="lesson-complete study-guide-button" onClick={generateStudyGuide} disabled={isStudyGuideLoading}>{isStudyGuideLoading ? "Building study guide…" : "Generate study guide"} <Sparkles size={14} /></button>
                    {studyGuides[selectedEntry.lesson.id] && <div className="study-guide" aria-live="polite">
                      <div className="study-guide-heading"><span className="section-kicker">YOUR AI STUDY GUIDE</span><button onClick={() => setStudyGuides((current) => { const next = { ...current }; delete next[selectedEntry.lesson.id]; return next; })}>Clear</button></div>
                      <h4>Lesson summary</h4><p>{studyGuides[selectedEntry.lesson.id].summary}</p>
                      <h4>Key concepts</h4><ul>{studyGuides[selectedEntry.lesson.id].concepts.map((concept, index) => <li key={concept.name + index}><strong>{concept.name}</strong><span>{concept.explanation}</span></li>)}</ul>
                      <h4>Important takeaways</h4><ul>{studyGuides[selectedEntry.lesson.id].takeaways.map((item, index) => <li key={index}>{item}</li>)}</ul>
                      <h4>Revision notes</h4><ul>{studyGuides[selectedEntry.lesson.id].revisionNotes.map((item, index) => <li key={index}>{item}</li>)}</ul>
                    </div>}
                    <input aria-label="Question for tutor" value={tutorQuestion} onChange={(event) => setTutorQuestion(event.target.value)} placeholder="What would you like to understand?" />
                    <button className="lesson-complete" onClick={askTutor} disabled={isTutorLoading}>{isTutorLoading ? "Thinking…" : "Ask local tutor"} <Sparkles size={14} /></button>
                    {tutorAnswer[selectedEntry.lesson.id] && <div className="tutor-answer" role="status">{tutorAnswer[selectedEntry.lesson.id]}</div>}
                    <small className="tutor-hint">Uses Ollama on your machine when available. Transcript stays in this browser and is sent only to your local app server.</small>
                  </div></aside>
              </> : <p>No lessons yet. Import a YouTube video or playlist to begin.</p>}
              <div className="workspace-lesson-list"><div className="section-heading"><div><span className="section-kicker">YOUR CURRICULUM</span><h3>All lessons</h3></div></div><button className="lesson-complete concept-roadmap-button" onClick={generateConceptRoadmap} disabled={isConceptRoadmapLoading}>{isConceptRoadmapLoading ? "Analyzing lesson concepts…" : "Build concept roadmap"} <Sparkles size={14} /></button>
                {conceptRoadmap && <section className="concept-graph-card">
                  <div className="concept-graph-header"><div><span className="section-kicker">VISUAL LEARNING MAP</span><h3>How your lessons connect</h3><p>Follow prerequisite links from left to right. Select a lesson to open it.</p></div><button className="graph-toggle" onClick={() => setShowConceptGraph((value) => !value)}>{showConceptGraph ? "Hide graph" : "Show graph"}</button></div>
                  {showConceptGraph && <div className="concept-graph-scroll">
                    <div className="concept-graph-canvas" style={{ width: Math.max(520, conceptRoadmap.orderedLessons.length * 250), height: 310 }}>
                      <svg className="concept-graph-edges" width={Math.max(520, conceptRoadmap.orderedLessons.length * 250)} height="310" aria-hidden="true">
                        {conceptRoadmap.orderedLessons.map((item, index) => item.prerequisites.map((prerequisite) => {
                          const sourceIndex = conceptRoadmap.orderedLessons.findIndex((candidate) => candidate.title.toLowerCase() === prerequisite.toLowerCase());
                          if (sourceIndex < 0 || sourceIndex === index) return null;
                          const sourceX = 24 + sourceIndex * 250 + 204;
                          const sourceY = 30 + (sourceIndex % 2) * 150 + 76;
                          const targetX = 24 + index * 250;
                          const targetY = 30 + (index % 2) * 150 + 76;
                          return <path key={item.lessonId + prerequisite} d={`M ${sourceX} ${sourceY} C ${sourceX + 28} ${sourceY}, ${targetX - 28} ${targetY}, ${targetX} ${targetY}`} />;
                        }))}
                      </svg>
                      {conceptRoadmap.orderedLessons.map((item, index) => {
                        const lesson = lessonEntries.find((entry) => entry.lesson.id === item.lessonId)?.lesson;
                        return <button key={item.lessonId} className={lesson?.done ? "concept-graph-node graph-node-done" : "concept-graph-node"} style={{ left: 24 + index * 250, top: 30 + (index % 2) * 150 }} onClick={() => openLesson(item.lessonId)} aria-label={`Open lesson: ${item.title}`}>
                          <span className="graph-node-number">{index + 1}</span><strong>{item.title}</strong><small>{item.concepts.slice(0, 3).join(" · ") || "Concepts not identified"}</small><span className="graph-node-status">{lesson?.done ? "Completed" : "Open lesson →"}</span>
                        </button>;
                      })}
                    </div>
                  </div>}
                  <div className="graph-legend"><span><i className="graph-legend-dot" /> Lesson</span><span><i className="graph-legend-dot done" /> Completed lesson</span><span>Lines indicate prerequisites</span></div>
                </section>}
                {conceptRoadmap && <div className="concept-roadmap-panel"><div className="study-guide-heading"><span className="section-kicker">PREREQUISITE-AWARE LEARNING ORDER</span><button onClick={() => setConceptRoadmap(null)}>Clear</button></div>{conceptRoadmap.warnings.map((warning, index) => <p className="concept-roadmap-warning" key={index}>{warning}</p>)}{conceptRoadmap.orderedLessons.map((item, index) => <div className="concept-roadmap-item" key={item.lessonId}><strong>{index + 1}. {item.title}</strong><span>Concepts: {item.concepts.join(", ") || "Not identified"}</span><span>Prerequisites: {item.prerequisites.join(", ") || "None identified"}</span></div>)}</div>}{modules.map((module) => <div className="roadmap-module" key={module.id}><div className="module-main"><span className="module-copy"><strong>{module.title}</strong><small>{module.subtitle}</small></span><span className="module-meta">{module.lessons.filter((lesson) => lesson.done).length}/{module.lessons.length} complete</span></div>{module.lessons.map((lesson) => <button key={lesson.id} className={selectedEntry?.lesson.id === lesson.id ? "lesson-row selected-lesson" : "lesson-row"} onClick={() => setSelectedLessonId(lesson.id)}><span className={lesson.done ? "lesson-status checked" : "lesson-status"}>{lesson.done && <Check size={11} />}</span><span>{lesson.title}</span><small>{lesson.duration}</small><span className={"lesson-type " + lesson.kind}>{lesson.kind}</span></button>)}</div>)}</div>
            </div> : activeNav === "Assessments" ? <div className="module-lessons"><div className="lesson-row"><span className="lesson-status">1</span><span><strong>Knowledge check</strong><small>Coming soon · Based on completed lessons</small></span><span className="lesson-type">QUIZ</span></div><p style={{ padding: 16, color: "var(--muted, #999)" }}>Assessments will become available as you complete more lessons.</p></div> : modules.map((module) => <div className="roadmap-module" key={module.id}>
              <button className="module-main" onClick={() => setExpanded(expanded === module.id ? "" : module.id)}>
                <span className="module-marker">{module.status === "completed" ? <Check size={15} /> : module.status === "current" ? <span className="marker-current" /> : <LockKeyhole size={13} />}</span>
                <span className="module-copy"><strong>{module.title}</strong><small>{module.subtitle}</small></span>
                <span className="module-meta">{module.lessons.filter((lesson) => lesson.done).length}/{module.lessons.length} lessons · {module.duration}</span>
                <ChevronDown size={16} className={expanded === module.id ? "chevron rotated" : "chevron"} />
              </button>
              {expanded === module.id && <div className="module-lessons">{module.lessons.map((lesson) => <button key={lesson.id} className="lesson-row" onClick={() => toggleLesson(module.id, lesson.id)}><span className={lesson.done ? "lesson-status checked" : "lesson-status"}>{lesson.done && <Check size={11} />}</span><span>{lesson.title}</span><small>{lesson.duration}</small><span className={"lesson-type " + lesson.kind}>{lesson.kind}</span></button>)}</div>}
            </div>)}
          </section>}
        </div>
      </section>

      {showImport && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && setShowImport(false)}><div className="import-modal" role="dialog" aria-modal="true" aria-labelledby="import-title"><button className="modal-close" onClick={() => setShowImport(false)}>×</button><div className="modal-icon"><Youtube size={22} /></div><span className="section-kicker">START SOMETHING NEW</span><h2 id="import-title">Turn a playlist into<br />your next big skill.</h2><p>Paste a YouTube video or playlist link. We&apos;ll turn it into a learning path you can actually follow.</p><label htmlFor="playlist-url">YOUTUBE VIDEO OR PLAYLIST URL</label><div className="url-input"><Youtube size={17} /><input id="playlist-url" value={playlistUrl} onChange={(event) => setPlaylistUrl(event.target.value)} placeholder="https://youtube.com/watch?v=... or playlist URL" /></div><div className="modal-hint"><Sparkles size={14} /> Free to get started. No AI credits required for the demo.</div>
              {notice && <p className="modal-error" role="alert">{notice}</p>}<button className="primary-button modal-submit" onClick={handleImport} disabled={isImporting}>{isImporting ? "Importing playlist…" : "Import playlist"} {!isImporting && <ArrowRight size={16} />}</button></div></div>}
    </main>
  );
}
