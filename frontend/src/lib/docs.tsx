import { getMDXComponents } from "@/components/docs/mdx-components";
import browserCollections from "collections/browser";
import { loader, source as createSource } from "fumadocs-core/source";

export const source = loader({
  baseUrl: "/docs",
  source: createSource({
    metas: [
      {
        type: "meta",
        path: "meta.json",
        data: {
          title: "Dr. SIEM",
          pages: ["index", "usage", "contributors", "agents"],
        },
      },
      {
        type: "meta",
        path: "agents/meta.json",
        data: {
          title: "Agents",
          pages: [
            "orchestrator",
            "rule-generator",
            "translator",
            "cti",
            "ttp-mapper",
            "optimizer",
            "tools",
          ],
        },
      },
    ],
    pages: [
      {
        type: "page",
        path: "index.mdx",
        slugs: [],
        data: {
          title: "Dr. SIEM",
          description:
            "Documentation for using the multi-agent SIEM detection engineering assistant.",
        },
      },
      {
        type: "page",
        path: "usage.mdx",
        slugs: ["usage"],
        data: {
          title: "How to use the app",
          description:
            "Practical guidance for getting reliable output from Dr. SIEM.",
        },
      },
      {
        type: "page",
        path: "contributors.mdx",
        slugs: ["contributors"],
        data: {
          title: "Contributors",
          description: "How to contribute to the Dr. SIEM codebase.",
        },
      },
      {
        type: "page",
        path: "agents/orchestrator.mdx",
        slugs: ["agents", "orchestrator"],
        data: {
          title: "Orchestrator",
          description:
            "The central routing agent for the Dr. SIEM multi-agent system.",
        },
      },
      {
        type: "page",
        path: "agents/rule-generator.mdx",
        slugs: ["agents", "rule-generator"],
        data: {
          title: "Rule Generator Agent",
          description:
            "Generates validated Sigma detection rules with ATT&CK context.",
        },
      },
      {
        type: "page",
        path: "agents/translator.mdx",
        slugs: ["agents", "translator"],
        data: {
          title: "Translator Agent",
          description:
            "Converts detection rules between Sigma, Splunk SPL, and QRadar AQL.",
        },
      },
      {
        type: "page",
        path: "agents/cti.mdx",
        slugs: ["agents", "cti"],
        data: {
          title: "CTI Analyst Agent",
          description:
            "Turns threat intelligence into behavior-focused Sigma detections.",
        },
      },
      {
        type: "page",
        path: "agents/ttp-mapper.mdx",
        slugs: ["agents", "ttp-mapper"],
        data: {
          title: "TTP Mapper Agent",
          description:
            "Maps SIEM rules to MITRE ATT&CK tactics and techniques.",
        },
      },
      {
        type: "page",
        path: "agents/optimizer.mdx",
        slugs: ["agents", "optimizer"],
        data: {
          title: "Optimizer Agent",
          description:
            "Compares two SIEM rules for redundancy, coverage, performance, and false positives.",
        },
      },
      {
        type: "page",
        path: "agents/tools.mdx",
        slugs: ["agents", "tools"],
        data: {
          title: "Tool reference",
          description: "Backend tools used by the Dr. SIEM agents.",
        },
      },
    ],
  }),
});

export const docsClient = browserCollections.docs.createClientLoader({
  component: (loaded) => {
    const Mdx = loaded.default;

    return <Mdx components={getMDXComponents()} />;
  },
});
