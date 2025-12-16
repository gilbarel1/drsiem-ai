// Resumable streams are disabled after LangChain migration.
// This stub prevents client-side errors when resumeStream() is called.

export async function GET() {
  return new Response(null, { status: 204 });
}


