"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { User } from "@supabase/supabase-js";
import { AssignmentForm } from "@/components/AssignmentForm";
import { AssignmentQueue } from "@/components/AssignmentQueue";
import { AuthPanel } from "@/components/AuthPanel";
import { FocusTimerPane } from "@/components/FocusTimerPane";
import { UpcomingHolidaysCard } from "@/components/UpcomingHolidaysCard";
import { WeeklyWorkloadCard } from "@/components/WeeklyWorkloadCard";
import { DEFAULT_PACE_PROFILE } from "@/lib/constants";
import { formatDuration, getTodayLocalDateString } from "@/lib/estimator";
import { getSupabaseClient } from "@/lib/supabase";
import {
  createAssignment,
  createAssignmentsBatch,
  createCourse,
  createStudySession,
  deleteAssignment,
  fetchWorkspaceData,
  markAssignmentCompleted,
  reopenAssignment,
  toggleStudySessionCompleted,
  updateAssignment,
  type CreateAssignmentDbInput,
  type CreateCourseInput,
  type CreateStudySessionInput,
  type UpdateAssignmentDbInput,
} from "@/lib/supabaseData";
import {
  SHORT_SESSION_ERROR,
  computeElapsedMs,
  getMinutesToLog,
} from "@/lib/timer";
import type {
  Assignment,
  Course,
  DetailedPaceProfile,
  PaceProfile,
  StudySession,
} from "@/lib/types";

const emptySubscribe = () => () => {};

const EMPTY_DETAILED_PACE: DetailedPaceProfile = {
  byType: DEFAULT_PACE_PROFILE,
  byCourse: {},
  byCourseAndType: {},
  global: { multiplier: 1.0, completedCount: 0 },
};

/**
 * Split-Screen Focus Workspace backed by Supabase Auth & Postgres tables
 * (courses, assignments, study_sessions) plus /api/holidays planning card.
 */
export function StudyWorkspace() {
  const isHydrated = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
  const supabase = isHydrated ? getSupabaseClient() : null;

  const [authResolved, setAuthResolved] = useState(false);
  const [user, setUser] = useState<User | null>(null);

  const [courses, setCourses] = useState<Course[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [studySessions, setStudySessions] = useState<StudySession[]>([]);
  const [paceProfile, setPaceProfile] = useState<PaceProfile>(
    DEFAULT_PACE_PROFILE,
  );
  const [detailedPace, setDetailedPace] =
    useState<DetailedPaceProfile>(EMPTY_DETAILED_PACE);
  const [hasLoadedData, setHasLoadedData] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);

  const titleInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedAssignmentId, setSelectedAssignmentId] = useState<
    string | null
  >(null);
  const [isRunning, setIsRunning] = useState(false);
  const [startedAtMs, setStartedAtMs] = useState<number | null>(null);
  const [accumulatedMs, setAccumulatedMs] = useState(0);
  const [nowMs, setNowMs] = useState(0);
  const [timerError, setTimerError] = useState<string | null>(null);
  const [timerNotice, setTimerNotice] = useState<string | null>(null);
  const [completionNotice, setCompletionNotice] = useState<string | null>(null);

  const refreshData = useCallback(async () => {
    if (!supabase) {
      return;
    }
    try {
      const snapshot = await fetchWorkspaceData(supabase);
      setDataError(null);
      setCourses(snapshot.courses);
      setAssignments(snapshot.assignments);
      setStudySessions(snapshot.studySessions);
      setPaceProfile(snapshot.paceProfile);
      setDetailedPace(snapshot.detailedPace);
      setHasLoadedData(true);
    } catch (err) {
      setDataError(
        err instanceof Error
          ? err.message
          : "Could not load your study data from Supabase.",
      );
      setHasLoadedData(true);
    }
  }, [supabase]);

  useEffect(() => {
    if (!supabase) {
      return;
    }

    let isMounted = true;

    void supabase.auth.getSession().then(({ data }) => {
      if (!isMounted) {
        return;
      }
      setUser(data.session?.user ?? null);
      setAuthResolved(true);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      setAuthResolved(true);
      if (!session?.user) {
        setCourses([]);
        setAssignments([]);
        setStudySessions([]);
        setPaceProfile(DEFAULT_PACE_PROFILE);
        setDetailedPace(EMPTY_DETAILED_PACE);
        setHasLoadedData(false);
        setSelectedAssignmentId(null);
        setIsRunning(false);
        setStartedAtMs(null);
        setAccumulatedMs(0);
      }
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [supabase]);

  useEffect(() => {
    if (!user || !supabase) {
      return;
    }
    let isMounted = true;
    void fetchWorkspaceData(supabase)
      .then((snapshot) => {
        if (!isMounted) {
          return;
        }
        setDataError(null);
        setCourses(snapshot.courses);
        setAssignments(snapshot.assignments);
        setStudySessions(snapshot.studySessions);
        setPaceProfile(snapshot.paceProfile);
        setDetailedPace(snapshot.detailedPace);
        setHasLoadedData(true);
      })
      .catch((err: unknown) => {
        if (!isMounted) {
          return;
        }
        setDataError(
          err instanceof Error
            ? err.message
            : "Could not load your study data from Supabase.",
        );
        setHasLoadedData(true);
      });
    return () => {
      isMounted = false;
    };
  }, [user, supabase]);

  useEffect(() => {
    if (!isRunning) {
      return;
    }
    const intervalId = window.setInterval(() => {
      const current = Date.now();
      setNowMs(current);
      if (
        timerError &&
        getMinutesToLog(
          computeElapsedMs(accumulatedMs, startedAtMs, true, current),
        ) !== null
      ) {
        setTimerError(null);
      }
    }, 250);
    return () => window.clearInterval(intervalId);
  }, [accumulatedMs, isRunning, startedAtMs, timerError]);

  const authReady = isHydrated && (!supabase || authResolved);

  const selectedAssignment =
    assignments.find(
      (item) => item.id === selectedAssignmentId && item.status === "Active",
    ) ?? null;

  const elapsedMs = computeElapsedMs(
    accumulatedMs,
    startedAtMs,
    isRunning,
    nowMs,
  );

  async function handleSignOut() {
    if (!supabase) {
      return;
    }
    await supabase.auth.signOut();
  }

  async function handleAddCourse(input: CreateCourseInput): Promise<Course> {
    if (!supabase || !user) {
      throw new Error("You must be signed in to add a course.");
    }
    const created = await createCourse(supabase, user.id, input);
    await refreshData();
    return created;
  }

  async function handleAddAssignment(input: CreateAssignmentDbInput) {
    if (!supabase || !user) {
      throw new Error("You must be signed in to add an assignment.");
    }
    await createAssignment(supabase, user.id, input);
    await refreshData();
  }

  async function handleBulkAddAssignments(inputs: CreateAssignmentDbInput[]) {
    if (!supabase || !user) {
      throw new Error("You must be signed in to import assignments.");
    }
    await createAssignmentsBatch(supabase, user.id, inputs);
    await refreshData();
  }

  function handleSelectAssignment(assignmentId: string) {
    if (
      assignmentId === selectedAssignmentId &&
      (isRunning || elapsedMs > 0)
    ) {
      return;
    }
    const now = Date.now();
    setSelectedAssignmentId(assignmentId);
    setAccumulatedMs(0);
    setStartedAtMs(now);
    setNowMs(now);
    setIsRunning(true);
    setTimerError(null);
    setTimerNotice(null);
  }

  function handleTogglePause() {
    if (!selectedAssignment) {
      return;
    }
    const now = Date.now();
    if (isRunning) {
      setAccumulatedMs(
        computeElapsedMs(accumulatedMs, startedAtMs, true, now),
      );
      setStartedAtMs(null);
      setNowMs(now);
      setIsRunning(false);
    } else {
      setStartedAtMs(now);
      setNowMs(now);
      setIsRunning(true);
      setTimerNotice(null);
    }
  }

  async function handleLogSession() {
    if (!selectedAssignment || !supabase || !user) {
      return;
    }
    const now = Date.now();
    const currentElapsedMs = computeElapsedMs(
      accumulatedMs,
      startedAtMs,
      isRunning,
      now,
    );
    const minutesToLog = getMinutesToLog(currentElapsedMs);

    if (minutesToLog === null) {
      setTimerError(SHORT_SESSION_ERROR);
      return;
    }

    try {
      await createStudySession(supabase, user.id, {
        assignmentId: selectedAssignment.id,
        plannedDate: getTodayLocalDateString(),
        durationMinutes: minutesToLog,
        completed: true,
      });
      await refreshData();

      setIsRunning(false);
      setStartedAtMs(null);
      setAccumulatedMs(0);
      setNowMs(now);
      setTimerError(null);
      setTimerNotice(
        `Logged ${formatDuration(minutesToLog)} to "${selectedAssignment.title}".`,
      );
    } catch (err) {
      setTimerError(
        err instanceof Error
          ? err.message
          : "Could not save study session to Supabase.",
      );
    }
  }

  async function handlePlanSession(input: CreateStudySessionInput) {
    if (!supabase || !user) {
      return;
    }
    await createStudySession(supabase, user.id, input);
    await refreshData();
  }

  async function handleToggleSessionCompleted(
    sessionId: string,
    completed: boolean,
  ) {
    if (!supabase || !user) {
      return;
    }
    await toggleStudySessionCompleted(supabase, user.id, sessionId, completed);
    await refreshData();
  }

  async function handleCompleteAssignment(assignmentId: string) {
    if (!supabase || !user) {
      return;
    }
    const target = assignments.find((item) => item.id === assignmentId);
    if (!target || target.status === "Completed") {
      return;
    }

    await markAssignmentCompleted(supabase, user.id, assignmentId);
    await refreshData();

    if (selectedAssignmentId === assignmentId) {
      setSelectedAssignmentId(null);
      setIsRunning(false);
      setStartedAtMs(null);
      setAccumulatedMs(0);
      setNowMs(0);
      setTimerError(null);
      setTimerNotice(null);
    }

    setCompletionNotice(
      `Marked "${target.title}" complete in Supabase (${formatDuration(target.loggedMinutes)} logged).`,
    );
  }

  async function handleReopenAssignment(assignmentId: string) {
    if (!supabase || !user) {
      return;
    }
    await reopenAssignment(supabase, user.id, assignmentId);
    await refreshData();
    setCompletionNotice(null);
  }

  async function handleUpdateAssignment(
    assignmentId: string,
    input: UpdateAssignmentDbInput,
  ) {
    if (!supabase || !user) {
      throw new Error("You must be signed in to update an assignment.");
    }
    await updateAssignment(supabase, user.id, assignmentId, input);
    await refreshData();
  }

  async function handleDeleteAssignment(assignmentId: string) {
    if (!supabase || !user) {
      throw new Error("You must be signed in to delete an assignment.");
    }
    await deleteAssignment(supabase, user.id, assignmentId);
    if (selectedAssignmentId === assignmentId) {
      setSelectedAssignmentId(null);
      setIsRunning(false);
      setStartedAtMs(null);
      setAccumulatedMs(0);
      setNowMs(0);
      setTimerError(null);
      setTimerNotice(null);
    }
    await refreshData();
  }

  async function handleLogManualTime(
    assignmentId: string,
    minutes: number,
    date: string,
  ) {
    if (!supabase || !user) {
      throw new Error("You must be signed in to log time.");
    }
    await createStudySession(supabase, user.id, {
      assignmentId,
      plannedDate: date,
      durationMinutes: minutes,
      completed: true,
    });
    await refreshData();
    const target = assignments.find((item) => item.id === assignmentId);
    setCompletionNotice(
      target
        ? `Logged ${formatDuration(minutes)} to "${target.title}".`
        : `Logged ${formatDuration(minutes)}.`,
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      <header className="bg-slate-900 text-slate-50 border-b border-slate-800">
        <div className="max-w-6xl mx-auto px-6 py-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold tracking-tight">
              Study-Time Estimator
            </h1>
            <p className="text-sm text-slate-300">
              Estimate realistic study hours, time your sessions, and calibrate
              to your personal pace.
            </p>
          </div>
          <div className="flex items-center gap-3">
            {user ? (
              <>
                <span className="text-xs text-slate-300">
                  Signed in as{" "}
                  <strong className="text-white">{user.email}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className="rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-100 transition-colors cursor-pointer"
                >
                  Sign Out
                </button>
              </>
            ) : (
              <span className="text-xs text-slate-400">
                v2 &bull; Supabase Postgres + Auth
              </span>
            )}
          </div>
        </div>
      </header>

      {!authReady ? (
        <main className="max-w-4xl mx-auto p-6">
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
            Checking your session...
          </div>
        </main>
      ) : !user ? (
        <main className="max-w-4xl mx-auto p-6 grid grid-cols-1 md:grid-cols-[1fr_320px] gap-6 items-start">
          <AuthPanel supabase={supabase} />
          <UpcomingHolidaysCard />
        </main>
      ) : (
        <main className="max-w-6xl mx-auto p-6 grid grid-cols-1 lg:grid-cols-[400px_1fr] gap-6 items-start">
          <aside className="lg:sticky lg:top-6 flex flex-col gap-5">
            <FocusTimerPane
              assignment={selectedAssignment}
              isRunning={isRunning}
              elapsedMs={elapsedMs}
              timerError={timerError}
              timerNotice={timerNotice}
              onTogglePause={handleTogglePause}
              onLogSession={() => void handleLogSession()}
              onCompleteAssignment={(id) => void handleCompleteAssignment(id)}
            />

            <AssignmentForm
              courses={courses}
              paceProfile={paceProfile}
              detailedPace={detailedPace}
              titleInputRef={titleInputRef}
              onAddCourse={handleAddCourse}
              onAddAssignment={handleAddAssignment}
              onBulkAddAssignments={handleBulkAddAssignments}
            />

            <WeeklyWorkloadCard assignments={assignments} />

            <UpcomingHolidaysCard />
          </aside>

          <div className="flex flex-col gap-4">
            {dataError && (
              <div
                role="alert"
                className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm font-medium text-red-700"
              >
                {dataError}
              </div>
            )}

            <AssignmentQueue
              assignments={assignments}
              studySessions={studySessions}
              paceProfile={paceProfile}
              detailedPace={detailedPace}
              hasLoaded={hasLoadedData}
              selectedAssignmentId={selectedAssignmentId}
              completionNotice={completionNotice}
              onFocusForm={() => {
                titleInputRef.current?.scrollIntoView({
                  behavior: "smooth",
                  block: "center",
                });
                titleInputRef.current?.focus();
              }}
              onSelectAssignment={handleSelectAssignment}
              onCompleteAssignment={handleCompleteAssignment}
              onReopenAssignment={handleReopenAssignment}
              onUpdateAssignment={handleUpdateAssignment}
              onDeleteAssignment={handleDeleteAssignment}
              onLogManualTime={handleLogManualTime}
              onPlanSession={handlePlanSession}
              onToggleSessionCompleted={handleToggleSessionCompleted}
            />
          </div>
        </main>
      )}
    </div>
  );
}
