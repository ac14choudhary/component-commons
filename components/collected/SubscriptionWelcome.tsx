"use client";

import Image from "next/image";
import { useId, useRef, useState } from "react";
import fieldNotes from "./media/subscription-field-notes.jpg";
import styles from "./SubscriptionWelcome.module.css";

type BenefitKind = "profile" | "assistant" | "editor";

type Benefit = {
  kind: BenefitKind;
  title: string;
  description: string;
};

const benefitsByDefault: readonly Benefit[] = [
  { kind: "profile", title: "Member profile", description: "A member badge and a quieter feed." },
  { kind: "assistant", title: "AI assistant", description: "Draft, plan, and explore ideas in one place." },
  { kind: "editor", title: "Coding tools", description: "Make and review changes alongside your code." },
];

const previewResults: Record<BenefitKind, string> = {
  profile: "Member badge applied to the profile preview.",
  assistant: "Studio day outline drafted in the assistant preview.",
  editor: "The code preview now uses a 16 pixel gap.",
};

const assistantRows = [
  { initial: "P", title: "Plan", detail: "Set the day’s priorities", scheduled: "9:00 · Pick two priorities" },
  { initial: "R", title: "Research", detail: "Gather the references", scheduled: "10:00 · Review references" },
  { initial: "W", title: "Write", detail: "Draft the first brief", scheduled: "11:30 · Draft the brief" },
];

type Props = {
  theme?: "light" | "dark";
  presentation?: "inline" | "dialog";
  title?: string;
  description?: string;
  benefits?: readonly Benefit[];
  actionLabel?: string;
  replay?: boolean;
  onContinue?: () => void;
};

function BenefitArt({ kind, active }: { kind: BenefitKind; active: boolean }) {
  if (kind === "profile") {
    return (
      <span className={styles.art} aria-hidden="true">
        <span className={styles.mark}>◎</span>
        <span className={styles.appWindow}>
          <span className={styles.postHeader}>
            <span className={styles.avatar}>{active ? "✓" : "F"}</span>
            <span><strong>Field Notes</strong><small>Today, on the road</small></span>
          </span>
          <span className={styles.postPhoto}>
            <Image src={fieldNotes} alt="" fill sizes="(max-width: 640px) 280px, 230px" />
          </span>
        </span>
        <span className={styles.floating}>
          <span className={styles.badge} key={String(active)} data-active={active}>✓</span>
          <span><strong>Studio membership</strong><small>{active ? "Badge applied" : "Member badge"}</small></span>
        </span>
      </span>
    );
  }

  if (kind === "assistant") {
    return (
      <span className={`${styles.art} ${styles.assistantArt}`} aria-hidden="true">
        <span className={styles.mark}>✦</span>
        <span className={styles.appWindow}>
          <span className={styles.windowTitle}>Studio assistant</span>
          {assistantRows.map(({ initial, title, detail, scheduled }) => (
            <span className={styles.assistantRow} key={title}>
              <span className={styles.avatar}>{initial}</span>
              <span><strong>{title}</strong><small>{active ? scheduled : detail}</small></span>
            </span>
          ))}
        </span>
        <span className={styles.floating}>
          <span className={styles.badge} key={String(active)} data-active={active}>✦</span>
          <span><strong>{active ? "Outline drafted" : "Plan a studio day"}</strong><small>{active ? "3 steps ready" : "Try a prompt"}</small></span>
        </span>
      </span>
    );
  }

  return (
    <span className={`${styles.art} ${styles.editorArt}`} aria-hidden="true">
      <span className={styles.mark}>›_</span>
      <span className={styles.appWindow}>
        <span className={styles.windowTitle}><span className={styles.windowDots}>•••</span> layout.css</span>
        <code className={styles.code}>
          <span><i>1</i> .workspace {"{"}</span>
          <span><i>2</i> &nbsp;display: grid;</span>
          <span className={styles.removed}><i>−</i> &nbsp;gap: 8px;</span>
          <span className={active ? styles.added : undefined}><i>{active ? "+" : "4"}</i> &nbsp;{active ? "gap: 16px;" : "padding: 24px;"}</span>
          <span><i>5</i> {"}"}</span>
        </code>
      </span>
      <span className={styles.floating}>
        <span className={styles.badge} key={String(active)} data-active={active}>{active ? "✓" : "↗"}</span>
        <span><strong>{active ? "Spacing updated" : "Increase the gap"}</strong><small>{active ? "16px applied" : "Preview an edit"}</small></span>
      </span>
    </span>
  );
}

export default function SubscriptionWelcome({
  theme = "dark",
  presentation = "inline",
  title = "Welcome to Studio Plus",
  description = "Explore what’s included in your subscription",
  benefits = benefitsByDefault,
  actionLabel = "Open workspace",
  replay = false,
  onContinue,
}: Props) {
  const headingId = useId();
  const descriptionId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const launcherRef = useRef<HTMLButtonElement>(null);
  const dismissRef = useRef<HTMLButtonElement>(null);
  const [inlineOpen, setInlineOpen] = useState(true);
  const [completed, setCompleted] = useState(false);
  const [activeBenefit, setActiveBenefit] = useState<BenefitKind | null>(null);
  const [entrance, setEntrance] = useState(0);
  const modal = presentation === "dialog";

  function focusLauncher() {
    requestAnimationFrame(() => launcherRef.current?.focus({ preventScroll: true }));
  }

  function dismiss() {
    if (modal) {
      dialogRef.current?.close();
    } else {
      setInlineOpen(false);
      focusLauncher();
    }
  }

  function launch() {
    setCompleted(false);
    setActiveBenefit(null);
    if (modal) {
      dialogRef.current?.showModal();
    } else {
      setInlineOpen(true);
      requestAnimationFrame(() => dismissRef.current?.focus({ preventScroll: true }));
    }
  }

  function continueToWorkspace() {
    setCompleted(true);
    dismiss();
    onContinue?.();
  }

  return (
    <div className={styles.root} data-theme={theme} data-collected="subscription-welcome">
      {replay && !modal && inlineOpen && (
        <button
          className={styles.replay}
          type="button"
          onClick={() => {
            setActiveBenefit(null);
            setEntrance(value => value + 1);
          }}
        >
          <span aria-hidden="true">↻</span> Replay entrance
        </button>
      )}
      <dialog
        ref={dialogRef}
        className={styles.dialog}
        data-presentation={presentation}
        open={modal ? undefined : inlineOpen}
        aria-labelledby={headingId}
        aria-describedby={descriptionId}
        onClose={modal ? focusLauncher : undefined}
        onClick={(event) => {
          if (modal && event.target === event.currentTarget) dismiss();
        }}
        onKeyDown={(event) => {
          if (!modal && event.key === "Escape") {
            event.preventDefault();
            dismiss();
          }
        }}
      >
        <div key={entrance} className={styles.layout}>
          <button ref={dismissRef} className={styles.close} type="button" aria-label="Close welcome" onClick={dismiss}>
            <span aria-hidden="true">×</span>
          </button>
          <header className={styles.intro}>
            <h2 id={headingId}>{title}</h2>
            <div className={styles.rule}><p id={descriptionId}>{description}</p></div>
          </header>
          <ul className={styles.benefits} role="list" aria-label="Included benefits">
            {benefits.map(({ kind, title, description }) => {
              const active = activeBenefit === kind;
              return (
                <li className={styles.benefit} key={kind}>
                  <button
                    className={styles.benefitButton}
                    type="button"
                    aria-label={`${title}. ${description}`}
                    aria-pressed={active}
                    onClick={() => setActiveBenefit(current => current === kind ? null : kind)}
                  >
                    <BenefitArt kind={kind} active={active} />
                    <span className={styles.benefitCopy}>{description}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          <p className={styles.srOnly} role="status">{activeBenefit ? previewResults[activeBenefit] : ""}</p>
          <div className={styles.footer}>
            <button className={styles.action} type="button" onClick={continueToWorkspace}>
              {actionLabel}<span aria-hidden="true">→</span>
            </button>
          </div>
        </div>
      </dialog>

      {(modal || !inlineOpen) && (
        <div className={styles.launcher}>
          {completed && <p role="status">Your workspace is ready.</p>}
          <button ref={launcherRef} className={styles.action} type="button" onClick={launch} aria-haspopup="dialog">
            View membership benefits<span aria-hidden="true">→</span>
          </button>
        </div>
      )}
    </div>
  );
}
