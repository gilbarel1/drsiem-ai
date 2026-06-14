import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { FingerprintIcon } from "@phosphor-icons/react";
import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/about")({
  component: RouteComponent,
});

const agentCards = [
  {
    name: "Rule Generator",
    badge: "Sigma",
    description:
      "Turns an attack technique or detection goal into a validated Sigma rule, enriches it with MITRE ATT&CK context, and checks the rule before returning it.",
    detail:
      "Best for creating a new detection from plain English, including correlation rules when the behavior needs thresholds or counts.",
  },
  {
    name: "Translator",
    badge: "Splunk / QRadar",
    description:
      "Converts detection logic between Sigma, Splunk SPL, and QRadar AQL while preserving the complete rule text.",
    detail:
      "Best for taking a Sigma-first workflow into the SIEM platform where the detection will run.",
  },
  {
    name: "CTI Analyst",
    badge: "Threat intel",
    description:
      "Reads unstructured reports, IOC lists, and threat intelligence, then extracts actionable indicators for a Sigma detection.",
    detail:
      "Best for moving from a blog post, campaign note, or raw intelligence feed into an operational rule.",
  },
  {
    name: "TTP Mapper",
    badge: "ATT&CK",
    description:
      "Analyzes a SIEM rule and maps it to the most relevant MITRE ATT&CK tactic, technique ID, and technique name.",
    detail:
      "Best for explaining coverage, tagging detections, and making rules easier to review in a detection library.",
  },
  {
    name: "Optimizer",
    badge: "Deduplication",
    description:
      "Compares two rules for redundancy using vector similarity, dependency analysis, coverage, performance, and false-positive review.",
    detail:
      "Best for deciding whether to keep one rule, keep both, or consolidate overlapping detections.",
  },
];

const workflowSteps = [
  "Generate or extract a Sigma rule from a security objective or CTI source.",
  "Translate the rule to the SIEM format used in production.",
  "Map the detection to ATT&CK so coverage is clear.",
  "Compare similar rules to reduce overlap and noisy alerting.",
];

const teamMembers = ["Gil Barel", "Amit Zarchi", "Tamir Shibli", "Tomer Siag"];

function RouteComponent() {
  return (
    <div className="min-h-screen overflow-y-auto bg-background text-foreground">
      <section className="mx-auto flex w-full max-w-6xl flex-col gap-12 px-6 py-8 md:px-10 md:py-12">
        <header className="flex flex-col gap-8">
          <nav className="flex items-center justify-between gap-4">
            <Link to="/" className="flex items-center gap-2 font-bold">
              <FingerprintIcon className="size-6 mb-1.5" />
              Dr. SIEM
            </Link>
            <div className="flex flex-wrap items-center justify-end gap-2">
              <Button asChild variant="ghost" size="sm">
                <Link to="/docs">Docs</Link>
              </Button>
              <Button asChild variant="ghost" size="sm">
                <Link to="/documents">Documents</Link>
              </Button>
              <Button asChild variant="ghost" size="sm">
                <Link to="/research">Research</Link>
              </Button>
              <Button asChild variant="ghost" size="sm">
                <Link to="/login">Log in</Link>
              </Button>
              <Button asChild size="sm">
                <Link to="/">Open app</Link>
              </Button>
            </div>
          </nav>

          <div className="flex flex-col gap-8">
            <div className="flex flex-col gap-6">
              <div className="flex flex-wrap gap-2">
                <Badge variant="secondary">Multi-agent SIEM assistant</Badge>
              </div>
              <div className="flex flex-col gap-4">
                <h1 className="max-w-3xl text-4xl font-semibold tracking-tight text-balance md:text-5xl">
                  AI agents for faster SIEM detection engineering.
                </h1>
                <p className="max-w-4xl text-muted-foreground text-lg text-balance">
                  Dr. SIEM helps create, translate, map, and optimize detection
                  rules from one guided workflow.
                </p>
              </div>
            </div>

            <div className="flex w-full flex-col gap-4 self-center md:max-w-5xl lg:max-w-6xl">
              <Card className="pt-0 pb-0">
                <video
                  className="aspect-video w-full bg-muted object-cover"
                  autoPlay
                  controls
                  loop
                  muted
                  playsInline
                  aria-label="Dr. SIEM app showcase video"
                >
                  <source src="/drsiem-showcase.mp4" type="video/mp4" />
                  Your browser does not support the video tag.
                </video>
              </Card>
              <div className="flex flex-col gap-2">
                <p className="text-sm font-medium">Built by</p>
                <div className="flex flex-wrap gap-2">
                  {teamMembers.map((member) => (
                    <Badge key={member} variant="outline">
                      {member}
                    </Badge>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </header>

        <Separator />

        <section>
          <Card>
            <CardHeader>
              <CardTitle>Orchestrated by one chat</CardTitle>
              <CardDescription>
                The orchestrator keeps requests inside the SIEM domain,
                decomposes multi-step tasks, and passes each agent output to the
                next step when a workflow depends on it.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-3 text-sm md:grid-cols-2">
                {workflowSteps.map((step, index) => (
                  <div key={step} className="flex gap-3">
                    <div className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-medium">
                      {index + 1}
                    </div>
                    <p className="text-muted-foreground">{step}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </section>

        <section className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <h2 className="text-2xl font-semibold tracking-tight">
              Specialized Sub-Agents
            </h2>
            <p className="max-w-2xl text-muted-foreground">
              Each sub-agent has a narrow responsibility, so complex detection
              tasks can be broken into clear, auditable stages.
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {agentCards.map((agent) => (
              <Card key={agent.name} size="sm">
                <CardHeader>
                  <CardTitle>{agent.name}</CardTitle>
                  <CardDescription>{agent.description}</CardDescription>
                  <CardAction>
                    <Badge variant="outline">{agent.badge}</Badge>
                  </CardAction>
                </CardHeader>
                <CardContent>
                  <p className="text-muted-foreground">{agent.detail}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        <footer className="flex flex-col gap-3 border-t border-border pt-6 text-sm text-muted-foreground md:flex-row md:items-center md:justify-between">
          <p>Dr. SIEM</p>
          <p>AI-assisted detection engineering for modern SIEM teams.</p>
        </footer>
      </section>
    </div>
  );
}
