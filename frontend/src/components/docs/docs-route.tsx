import { docsClient, source } from "@/lib/docs";
import { DocsBody, DocsDescription, DocsPage, DocsTitle } from "fumadocs-ui/page";
import { DocsLayout } from "fumadocs-ui/layouts/docs";
import { Link, useLocation } from "@tanstack/react-router";
import { Suspense } from "react";

export function DocsRoute() {
  const { pathname } = useLocation();
  const slug = pathname.replace(/^\/docs\/?/, "");
  const slugs = slug.split("/").filter(Boolean);
  const page = source.getPage(slugs);

  return (
    <DocsLayout
      tree={source.pageTree}
      nav={{
        title: "Dr. SIEM Docs",
        url: "/docs",
      }}
      links={[
        {
          type: "main",
          text: "Open app",
          url: "/",
        },
        {
          type: "main",
          text: "About",
          url: "/about",
        },
        {
          type: "main",
          text: "Documents",
          url: "/documents",
        },
        {
          type: "main",
          text: "Research",
          url: "/research",
        },
        {
          type: "main",
          text: "Log in",
          url: "/login",
        },
      ]}
      searchToggle={{ enabled: false }}
      themeSwitch={{ enabled: false }}
    >
      {page ? <DocumentationPage key={page.path} page={page} /> : <DocsNotFound />}
    </DocsLayout>
  );
}

function DocumentationPage({
  page,
}: {
  page: NonNullable<ReturnType<typeof source.getPage>>;
}) {
  const data = page.data as typeof page.data & {
    toc?: Parameters<typeof DocsPage>[0]["toc"];
  };

  return (
    <DocsPage toc={data.toc}>
      <DocsTitle>{data.title}</DocsTitle>
      <DocsDescription>{data.description}</DocsDescription>
      <DocsBody>
        <Suspense fallback={<p>Loading documentation...</p>}>
          <MdxContent path={page.path} />
        </Suspense>
      </DocsBody>
    </DocsPage>
  );
}

function MdxContent({ path }: { path: string }) {
  return <>{docsClient.useContent(path)}</>;
}

function DocsNotFound() {
  return (
    <DocsPage>
      <DocsTitle>Page not found</DocsTitle>
      <DocsDescription>
        The documentation page you requested does not exist.
      </DocsDescription>
      <DocsBody>
        <p>
          Return to the <Link to="/docs">documentation home</Link>.
        </p>
      </DocsBody>
    </DocsPage>
  );
}
