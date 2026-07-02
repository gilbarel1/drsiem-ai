import { ReturnLink } from "@/components/return-header";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { createFileRoute } from "@tanstack/react-router";
import { Download, Eye, Microscope } from "lucide-react";

export const Route = createFileRoute("/research")({
  component: RouteComponent,
});

const researchDocuments = [
  {
    title: "LLMCloudHunter",
    description:
      "Research on harnessing LLMs for automated extraction in cloud security workflows.",
    href: "/research/LLMCloudHunter - Harnessing LLMs for Automated Extraction of.pdf",
  },
  {
    title: "Rule-ATT&CK Mapper (RAM)",
    description: "Research on mapping SIEM rules to ATT&CK tactics, techniques, and procedures.",
    href: "/research/Rule-ATT&CK Mapper (RAM) - Mapping SIEM Rules to TTPs.pdf",
  },
  {
    title: "RuleGenie",
    description: "Research on SIEM detection rule set optimization.",
    href: "/research/RuleGenie - SIEM Detection Rule Set Optimization.pdf",
  },
];

function RouteComponent() {
  return (
    <div className="min-h-screen overflow-y-auto bg-background text-foreground">
      <section className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-6 py-8 md:px-10 md:py-12">
        <ReturnLink to="/about" />

        <header className="flex flex-col gap-3">
          <div className="flex items-center gap-3">
            <Microscope className="size-8" />
            <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">
              Research
            </h1>
          </div>
          <p className="max-w-2xl text-muted-foreground">
            View or download the research papers.
          </p>
        </header>

        <div className="grid gap-4 md:grid-cols-2">
          {researchDocuments.map((document) => (
            <Card key={document.href}>
              <CardHeader>
                <CardTitle className="text-xl">{document.title}</CardTitle>
                <CardDescription>{document.description}</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                <Button asChild variant="outline">
                  <a href={document.href} target="_blank" rel="noreferrer">
                    <Eye />
                    View
                  </a>
                </Button>
                <Button asChild>
                  <a href={document.href} download>
                    <Download />
                    Download
                  </a>
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}
