import {
  AbsoluteFill,
  Easing,
  interpolate,
  Sequence,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import {
  ArrowRight,
  Bot,
  Check,
  CircleDot,
  Code2,
  Crosshair,
  Database,
  FileCheck2,
  Fingerprint,
  Globe2,
  Languages,
  Layers3,
  Search,
  ShieldCheck,
  Sparkles,
  Workflow,
} from "lucide-react";
import type { CSSProperties, ReactNode } from "react";

const colors = {
  bg: "#f5f5f3",
  surface: "#ffffff",
  surfaceAlt: "#eeeeeb",
  ink: "#171717",
  muted: "#6b6b66",
  border: "#d8d8d2",
  accent: "#2563eb",
  accentSoft: "#e7efff",
  green: "#059669",
  greenSoft: "#dff7ec",
  amber: "#b45309",
  amberSoft: "#fff4dc",
  dark: "#111111",
};

const agentScenes = [
  {
    time: "00:19",
    title: "Rule Generator Agent",
    badge: "Sigma",
    icon: FileCheck2,
    prompt: "Generate a Sigma detection for suspicious PowerShell download activity.",
    steps: [
      "Interprets the detection goal",
      "Searches ATT&CK techniques",
      "Builds and validates the Sigma rule",
    ],
    tool: {
      name: "getTechnique",
      query: "powershell download cradle",
      result: "T1059.001: PowerShell",
    },
    outputTitle: "Validated Sigma Rule",
    output: [
      "title: Suspicious PowerShell Download Cradle",
      "detection:",
      "  selection:",
      "    Image|endswith: \\powershell.exe",
      "    CommandLine|contains:",
      "      - Invoke-WebRequest",
      "      - DownloadString",
    ],
  },
  {
    time: "00:33",
    title: "Translator Agent",
    badge: "Splunk / QRadar",
    icon: Languages,
    prompt: "Translate this Sigma rule into Splunk SPL and QRadar AQL.",
    steps: [
      "Preserves the full detection logic",
      "Uses platform translators",
      "Returns production-ready query text",
    ],
    tool: {
      name: "translateSigmaToSplunk",
      query: "Sigma YAML",
      result: "Splunk SPL",
    },
    outputTitle: "Splunk SPL",
    output: [
      'index=windows Image="*\\\\powershell.exe"',
      'CommandLine IN ("*Invoke-WebRequest*", "*DownloadString*")',
      "| stats count by host, user, CommandLine",
    ],
  },
  {
    time: "00:47",
    title: "TTP Mapping Agent",
    badge: "MITRE ATT&CK",
    icon: Crosshair,
    prompt: "Which ATT&CK techniques does this detection cover?",
    steps: [
      "Analyzes rule fields and conditions",
      "Searches the ATT&CK knowledge base",
      "Returns tactic, technique ID, and name",
    ],
    tool: {
      name: "getTechnique",
      query: "PowerShell command execution",
      result: "T1059.001: PowerShell",
    },
    outputTitle: "Coverage Mapping",
    output: [
      "Tactic: Execution",
      "Technique: T1059.001 - PowerShell",
      "Confidence: High",
    ],
  },
  {
    time: "01:01",
    title: "CTI Analyst Agent",
    badge: "Threat intel",
    icon: Globe2,
    prompt: "Extract detection logic from this threat report and turn it into Sigma.",
    steps: [
      "Fetches CTI URLs",
      "Extracts behaviors and indicators",
      "Converts intelligence into detections",
    ],
    tool: {
      name: "fetchCtiUrl",
      query: "campaign report URL",
      result: "Report retrieved and parsed",
    },
    outputTitle: "Actionable Intelligence",
    output: [
      "Behavior: Office child process spawning PowerShell",
      "Indicator: encoded command usage",
      "Detection: Sigma draft ready",
    ],
  },
  {
    time: "01:15",
    title: "Optimizer Agent",
    badge: "Deduplication",
    icon: Layers3,
    prompt: "Compare these two rules and recommend whether to keep, merge, or retire.",
    steps: [
      "Compares overlap and coverage",
      "Reviews performance and false positives",
      "Recommends the cleanest rule set",
    ],
    tool: {
      name: "rule comparison",
      query: "Sigma A vs Sigma B",
      result: "Consolidate with conditions",
    },
    outputTitle: "Optimization Decision",
    output: [
      "Similarity: 86%",
      "Recommendation: merge overlapping logic",
      "Reason: same behavior, broader coverage in Rule B",
    ],
  },
];

function fade(frame: number, start: number, duration = 24) {
  return interpolate(frame, [start, start + duration], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.16, 1, 0.3, 1),
  });
}

function slideUp(frame: number, start: number, amount = 28) {
  return interpolate(frame, [start, start + 32], [amount, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.16, 1, 0.3, 1),
  });
}

function useSequenceFrame() {
  return useCurrentFrame();
}

function Background() {
  const frame = useCurrentFrame();
  const drift = interpolate(frame, [0, 2700], [0, 90], {
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill
      style={{
        background: colors.bg,
        overflow: "hidden",
        fontFamily:
          "Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif",
        color: colors.ink,
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: 0,
          opacity: 0.48,
          backgroundImage:
            "linear-gradient(#dadad5 1px, transparent 1px), linear-gradient(90deg, #dadad5 1px, transparent 1px)",
          backgroundSize: "56px 56px",
          transform: `translate3d(${-drift}px, ${drift * 0.45}px, 0)`,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 0,
          height: 180,
          background:
            "linear-gradient(180deg, rgba(245,245,243,0.92), rgba(245,245,243,0))",
        }}
      />
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          height: 220,
          background:
            "linear-gradient(0deg, rgba(245,245,243,0.96), rgba(245,245,243,0))",
        }}
      />
    </AbsoluteFill>
  );
}

function BrandMark({ size = 44 }: { size?: number }) {
  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: 10,
        background: colors.dark,
        color: "white",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Fingerprint size={size * 0.55} strokeWidth={2.2} />
    </div>
  );
}

function Pill({
  children,
  tone = "neutral",
  icon,
}: {
  children: ReactNode;
  tone?: "neutral" | "blue" | "green" | "amber";
  icon?: ReactNode;
}) {
  const palette = {
    neutral: { bg: colors.surfaceAlt, fg: colors.ink, border: colors.border },
    blue: { bg: colors.accentSoft, fg: colors.accent, border: "#b8cdfd" },
    green: { bg: colors.greenSoft, fg: colors.green, border: "#a9e7cc" },
    amber: { bg: colors.amberSoft, fg: colors.amber, border: "#f4d28c" },
  }[tone];

  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 8,
        height: 36,
        padding: "0 14px",
        borderRadius: 18,
        background: palette.bg,
        color: palette.fg,
        border: `1px solid ${palette.border}`,
        fontSize: 18,
        fontWeight: 650,
        whiteSpace: "nowrap",
      }}
    >
      {icon}
      {children}
    </div>
  );
}

function Shell({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return (
    <div
      style={{
        width: 1480,
        height: 810,
        borderRadius: 18,
        border: `1px solid ${colors.border}`,
        background: colors.surface,
        boxShadow: "0 30px 90px rgba(0,0,0,0.14)",
        overflow: "hidden",
        display: "grid",
        gridTemplateColumns: "300px 1fr",
        ...style,
      }}
    >
      {children}
    </div>
  );
}

function Sidebar({ active = "New detection" }: { active?: string }) {
  const items = [
    "New detection",
    "CTI report to Sigma",
    "Sigma to Splunk",
    "ATT&CK mapping",
    "Rule deduplication",
  ];

  return (
    <div
      style={{
        borderRight: `1px solid ${colors.border}`,
        background: "#fbfbfa",
        padding: 24,
        display: "flex",
        flexDirection: "column",
        gap: 22,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <BrandMark size={40} />
        <div>
          <div style={{ fontSize: 22, fontWeight: 800 }}>Dr. SIEM</div>
          <div style={{ fontSize: 13, color: colors.muted }}>AI SIEM Agent</div>
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {items.map((item) => {
          const selected = item === active;
          return (
            <div
              key={item}
              style={{
                padding: "12px 14px",
                borderRadius: 8,
                background: selected ? colors.dark : "transparent",
                color: selected ? "white" : colors.muted,
                fontSize: 15,
                fontWeight: selected ? 750 : 550,
              }}
            >
              {item}
            </div>
          );
        })}
      </div>
      <div style={{ marginTop: "auto", display: "flex", flexDirection: "column", gap: 10 }}>
        <Pill tone="green" icon={<Check size={16} />}>
          Domain guarded
        </Pill>
        <Pill tone="blue" icon={<Database size={16} />}>
          ATT&CK indexed
        </Pill>
      </div>
    </div>
  );
}

function ChatInput({ text, progress = 1 }: { text: string; progress?: number }) {
  const visible = text.slice(0, Math.round(text.length * progress));
  return (
    <div
      style={{
        height: 72,
        border: `1px solid ${colors.border}`,
        borderRadius: 36,
        background: "#f1f1ee",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "0 12px 0 28px",
        boxShadow: "0 14px 34px rgba(0,0,0,0.08)",
      }}
    >
      <div style={{ fontSize: 20, color: visible ? colors.ink : colors.muted }}>
        {visible || "How can I help you today?"}
      </div>
      <div
        style={{
          width: 48,
          height: 48,
          borderRadius: 24,
          background: colors.dark,
          color: "white",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <ArrowRight size={22} />
      </div>
    </div>
  );
}

function HeroScene() {
  const frame = useSequenceFrame();
  const typed = interpolate(frame, [78, 150], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
      <div style={{ width: 1540, display: "grid", gridTemplateColumns: "1fr 0.9fr", gap: 54 }}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "center" }}>
          <div
            style={{
              opacity: fade(frame, 4),
              transform: `translateY(${slideUp(frame, 4)}px)`,
              display: "flex",
              alignItems: "center",
              gap: 16,
              marginBottom: 34,
            }}
          >
            <BrandMark size={58} />
            <Pill tone="blue" icon={<Sparkles size={18} />}>
              Multi-agent SIEM assistant
            </Pill>
          </div>
          <h1
            style={{
              opacity: fade(frame, 16),
              transform: `translateY(${slideUp(frame, 16)}px)`,
              fontSize: 88,
              lineHeight: 0.96,
              letterSpacing: 0,
              margin: 0,
              maxWidth: 820,
            }}
          >
            Detection engineering without the swivel-chair work.
          </h1>
          <p
            style={{
              opacity: fade(frame, 42),
              transform: `translateY(${slideUp(frame, 42)}px)`,
              fontSize: 30,
              lineHeight: 1.28,
              color: colors.muted,
              margin: "28px 0 0",
              maxWidth: 760,
            }}
          >
            Dr. SIEM creates, translates, maps, and optimizes detection rules through
            one auditable chat workflow.
          </p>
        </div>
        <div
          style={{
            opacity: fade(frame, 42),
            transform: `translateY(${slideUp(frame, 42, 44)}px)`,
          }}
        >
          <Shell style={{ width: 690, height: 660, gridTemplateColumns: "1fr" }}>
            <div style={{ padding: 42, display: "flex", flexDirection: "column", gap: 24 }}>
              <div style={{ display: "flex", gap: 12 }}>
                {["Generate Sigma", "Translate", "Map ATT&CK", "Optimize"].map((item, index) => (
                  <Pill key={item} tone={index === 0 ? "blue" : "neutral"}>
                    {item}
                  </Pill>
                ))}
              </div>
              <div
                style={{
                  flex: 1,
                  border: `1px solid ${colors.border}`,
                  borderRadius: 12,
                  background: "#fbfbfa",
                  padding: 26,
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                }}
              >
                <div>
                  <h2 style={{ fontSize: 40, margin: 0 }}>Hello! I'm Dr. SIEM</h2>
                  <p style={{ fontSize: 25, color: colors.muted, marginTop: 10 }}>
                    Your AI SIEM Agent
                  </p>
                </div>
                <ChatInput
                  progress={typed}
                  text="Generate a Sigma rule for suspicious PowerShell downloads"
                />
              </div>
            </div>
          </Shell>
        </div>
      </div>
    </AbsoluteFill>
  );
}

function OrchestratorScene() {
  const frame = useSequenceFrame();
  const nodes = [
    { label: "Orchestrator", icon: Workflow, tone: "blue" as const },
    { label: "Rule Generator", icon: FileCheck2, tone: "green" as const },
    { label: "Translator", icon: Languages, tone: "neutral" as const },
    { label: "TTP Mapper", icon: Crosshair, tone: "neutral" as const },
    { label: "CTI Analyst", icon: Globe2, tone: "neutral" as const },
    { label: "Optimizer", icon: Layers3, tone: "amber" as const },
  ];

  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
      <div style={{ width: 1500 }}>
        <div
          style={{
            opacity: fade(frame, 0),
            transform: `translateY(${slideUp(frame, 0)}px)`,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "end",
            marginBottom: 36,
          }}
        >
          <div>
            <Pill tone="blue" icon={<Bot size={18} />}>
              One chat, specialized agents
            </Pill>
            <h2 style={{ fontSize: 62, margin: "20px 0 0" }}>
              The orchestrator chooses the right expert for each step.
            </h2>
          </div>
          <div style={{ color: colors.muted, fontSize: 24, width: 420, lineHeight: 1.28 }}>
            Complex requests become a chain of narrow, reviewable agent actions.
          </div>
        </div>
        <div
          style={{
            opacity: fade(frame, 24),
            transform: `translateY(${slideUp(frame, 24, 38)}px)`,
            border: `1px solid ${colors.border}`,
            borderRadius: 18,
            background: colors.surface,
            padding: 42,
            display: "grid",
            gridTemplateColumns: "1fr 1fr 1fr",
            gap: 18,
            boxShadow: "0 28px 80px rgba(0,0,0,0.12)",
          }}
        >
          {nodes.map((node, index) => {
            const Icon = node.icon;
            const active = frame > 50 + index * 16;
            return (
              <div
                key={node.label}
                style={{
                  minHeight: 150,
                  border: `1px solid ${active ? colors.accent : colors.border}`,
                  borderRadius: 12,
                  background: active ? colors.accentSoft : "#fbfbfa",
                  padding: 24,
                  opacity: fade(frame, 32 + index * 10),
                  transform: `translateY(${slideUp(frame, 32 + index * 10, 24)}px)`,
                }}
              >
                <Pill tone={node.tone} icon={<Icon size={16} />}>
                  {node.label}
                </Pill>
                <div style={{ marginTop: 22, fontSize: 22, fontWeight: 760 }}>
                  {index === 0
                    ? "Routes SIEM tasks"
                    : index === 1
                      ? "Creates detection logic"
                      : index === 2
                        ? "Targets SIEM platforms"
                        : index === 3
                          ? "Explains coverage"
                          : index === 4
                            ? "Reads intel sources"
                            : "Reduces duplication"}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
}

function AgentScene({ index }: { index: number }) {
  const frame = useSequenceFrame();
  const scene = agentScenes[index];
  const Icon = scene.icon;
  const typed = interpolate(frame, [20, 72], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const scan = interpolate(frame, [88, 260], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
      <Shell
        style={{
          opacity: fade(frame, 0),
          transform: `translateY(${slideUp(frame, 0, 30)}px)`,
        }}
      >
        <Sidebar active={scene.title.replace(" Agent", "")} />
        <div style={{ padding: "34px 42px", display: "flex", flexDirection: "column", gap: 24 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
              <Pill tone="blue" icon={<Icon size={17} />}>
                {scene.title}
              </Pill>
              <Pill>{scene.badge}</Pill>
            </div>
            <div style={{ color: colors.muted, fontSize: 18 }}>{scene.time}</div>
          </div>

          <div style={{ flex: 1, display: "grid", gridTemplateRows: "auto 1fr", gap: 24 }}>
            <ChatInput text={scene.prompt} progress={typed} />
            <div style={{ display: "grid", gridTemplateColumns: "0.95fr 1.05fr", gap: 24 }}>
              <div
                style={{
                  border: `1px solid ${colors.border}`,
                  borderRadius: 12,
                  padding: 24,
                  background: "#fbfbfa",
                  display: "flex",
                  flexDirection: "column",
                  gap: 18,
                }}
              >
                <div style={{ fontSize: 26, fontWeight: 800 }}>Agent activity</div>
                {scene.steps.map((step, stepIndex) => {
                  const active = frame > 86 + stepIndex * 42;
                  return (
                    <div
                      key={step}
                      style={{
                        display: "flex",
                        gap: 14,
                        alignItems: "center",
                        opacity: fade(frame, 76 + stepIndex * 28),
                      }}
                    >
                      <div
                        style={{
                          width: 32,
                          height: 32,
                          borderRadius: 16,
                          background: active ? colors.green : colors.surfaceAlt,
                          color: active ? "white" : colors.muted,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          flexShrink: 0,
                        }}
                      >
                        {active ? <Check size={17} /> : <CircleDot size={16} />}
                      </div>
                      <div style={{ fontSize: 22, color: active ? colors.ink : colors.muted }}>
                        {step}
                      </div>
                    </div>
                  );
                })}

                <div
                  style={{
                    marginTop: 10,
                    border: `1px solid ${colors.border}`,
                    borderRadius: 10,
                    overflow: "hidden",
                    opacity: fade(frame, 130),
                  }}
                >
                  <div
                    style={{
                      height: 44,
                      background: colors.dark,
                      color: "white",
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                      padding: "0 16px",
                      fontSize: 17,
                      fontWeight: 760,
                    }}
                  >
                    <Search size={17} />
                    {scene.tool.name}
                  </div>
                  <div style={{ padding: 16, display: "flex", flexDirection: "column", gap: 12 }}>
                    <Pill tone="amber">{scene.tool.query}</Pill>
                    <Pill tone="green">{scene.tool.result}</Pill>
                  </div>
                </div>
              </div>

              <div
                style={{
                  border: `1px solid ${colors.border}`,
                  borderRadius: 12,
                  background: colors.surface,
                  padding: 24,
                  position: "relative",
                  overflow: "hidden",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <div style={{ fontSize: 26, fontWeight: 800 }}>{scene.outputTitle}</div>
                  <Pill tone="green" icon={<ShieldCheck size={16} />}>
                    Ready
                  </Pill>
                </div>
                <div
                  style={{
                    marginTop: 22,
                    borderRadius: 10,
                    background: "#111111",
                    color: "#f4f4f1",
                    padding: 22,
                    minHeight: 400,
                    fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                    fontSize: 22,
                    lineHeight: 1.55,
                    whiteSpace: "pre-wrap",
                    position: "relative",
                    overflow: "hidden",
                  }}
                >
                  {scene.output.map((line) => line).join("\n")}
                  <div
                    style={{
                      position: "absolute",
                      left: 0,
                      right: 0,
                      top: `${scan * 100}%`,
                      height: 80,
                      background:
                        "linear-gradient(180deg, rgba(37,99,235,0), rgba(37,99,235,0.26), rgba(37,99,235,0))",
                    }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </Shell>
    </AbsoluteFill>
  );
}

function WorkflowScene() {
  const frame = useSequenceFrame();
  const steps = [
    "Generate or extract Sigma",
    "Translate to production SIEM",
    "Map to MITRE ATT&CK",
    "Optimize overlapping rules",
  ];

  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
      <div style={{ width: 1500 }}>
        <div
          style={{
            opacity: fade(frame, 0),
            transform: `translateY(${slideUp(frame, 0)}px)`,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 40,
          }}
        >
          <div>
            <Pill tone="green" icon={<Check size={18} />}>
              End-to-end workflow
            </Pill>
            <h2 style={{ fontSize: 64, margin: "20px 0 0", maxWidth: 930 }}>
              From raw security intent to reviewed detection coverage.
            </h2>
          </div>
          <BrandMark size={72} />
        </div>

        <div
          style={{
            border: `1px solid ${colors.border}`,
            borderRadius: 18,
            background: colors.surface,
            padding: 34,
            boxShadow: "0 28px 80px rgba(0,0,0,0.12)",
          }}
        >
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 16 }}>
            {steps.map((step, index) => (
              <div
                key={step}
                style={{
                  minHeight: 230,
                  border: `1px solid ${colors.border}`,
                  borderRadius: 12,
                  padding: 24,
                  background: index % 2 === 0 ? "#fbfbfa" : colors.accentSoft,
                  opacity: fade(frame, 24 + index * 18),
                  transform: `translateY(${slideUp(frame, 24 + index * 18, 26)}px)`,
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                }}
              >
                <div style={{ fontSize: 48, fontWeight: 850 }}>{index + 1}</div>
                <div style={{ fontSize: 25, lineHeight: 1.18, fontWeight: 760 }}>{step}</div>
              </div>
            ))}
          </div>
          <div
            style={{
              marginTop: 28,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 16,
              opacity: fade(frame, 116),
            }}
          >
            <Pill tone="blue" icon={<Code2 size={17} />}>
              Sigma
            </Pill>
            <ArrowRight size={24} color={colors.muted} />
            <Pill tone="blue" icon={<Database size={17} />}>
              Splunk / QRadar
            </Pill>
            <ArrowRight size={24} color={colors.muted} />
            <Pill tone="green" icon={<Crosshair size={17} />}>
              ATT&CK coverage
            </Pill>
            <ArrowRight size={24} color={colors.muted} />
            <Pill tone="amber" icon={<Layers3 size={17} />}>
              Cleaner rule library
            </Pill>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
}

function ClosingScene() {
  const frame = useSequenceFrame();

  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
      <div
        style={{
          width: 1420,
          textAlign: "center",
          opacity: fade(frame, 0),
          transform: `translateY(${slideUp(frame, 0, 34)}px)`,
        }}
      >
        <div style={{ display: "flex", justifyContent: "center", marginBottom: 30 }}>
          <BrandMark size={88} />
        </div>
        <h2 style={{ fontSize: 86, lineHeight: 1, margin: 0 }}>Dr. SIEM</h2>
        <p style={{ fontSize: 34, color: colors.muted, lineHeight: 1.3, margin: "24px auto 0", maxWidth: 900 }}>
          AI-assisted detection engineering for modern SIEM teams.
        </p>
        <div style={{ marginTop: 46, display: "flex", justifyContent: "center", gap: 14 }}>
          <Pill tone="blue">Create</Pill>
          <Pill tone="green">Translate</Pill>
          <Pill tone="blue">Map</Pill>
          <Pill tone="amber">Optimize</Pill>
        </div>
      </div>
    </AbsoluteFill>
  );
}

export function DrSiemShowcase() {
  const { fps } = useVideoConfig();

  return (
    <AbsoluteFill>
      <Background />
      <Sequence from={0} durationInFrames={12 * fps}>
        <HeroScene />
      </Sequence>
      <Sequence from={12 * fps} durationInFrames={7 * fps}>
        <OrchestratorScene />
      </Sequence>
      {agentScenes.map((_, index) => (
        <Sequence key={index} from={(19 + index * 14) * fps} durationInFrames={14 * fps}>
          <AgentScene index={index} />
        </Sequence>
      ))}
      <Sequence from={82 * fps} durationInFrames={6 * fps}>
        <WorkflowScene />
      </Sequence>
      <Sequence from={88 * fps} durationInFrames={2 * fps}>
        <ClosingScene />
      </Sequence>
    </AbsoluteFill>
  );
}
