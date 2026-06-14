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
import { Download, Eye, FileText } from "lucide-react";

export const Route = createFileRoute("/documents")({
  component: RouteComponent,
});

const documents = [
  {
    title: "Architecture Design Document",
    description:
      "System architecture, core components, and design decisions for Dr. SIEM.",
    href: "/dr-siem-architecture-design-document.pdf",
  },
  {
    title: "Testing Document",
    description:
      "Testing methodology, scenarios, and validation notes for the project.",
    href: "/dr-siem-testing-document.pdf",
  },
  {
    title: "User Survey",
    description:
      "Survey material and feedback collection used during product validation.",
    href: "/dr-siem-user-survey.pdf",
  },
  {
    title: "Testing Iteration 3",
    description:
      "Third testing iteration results and follow-up validation details.",
    href: "/dr-siem-testing-iteration-3.pdf",
  },
];

function RouteComponent() {
  return (
    <div className="min-h-screen overflow-y-auto bg-background text-foreground">
      <section className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-6 py-8 md:px-10 md:py-12">
        <ReturnLink />

        <header className="flex flex-col gap-3">
          <div className="flex items-center gap-3">
            <FileText className="size-8" />
            <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">
              Documents
            </h1>
          </div>
          <p className="max-w-2xl text-muted-foreground">
            View or download the project documents.
          </p>
        </header>

        <div className="grid gap-4 md:grid-cols-2">
          {documents.map((document) => (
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
