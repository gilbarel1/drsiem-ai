import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { authClient } from "../lib/auth";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ReturnLink } from "@/components/return-header";

export const Route = createFileRoute("/login")({
  component: RouteComponent,
  beforeLoad: async () => {
    const { data } = await authClient.getSession();
    if (data?.session) {
      throw redirect({
        to: "/",
      });
    }
  },
});

const signInWithGoogle = async () => {
  try {
    await authClient.signIn.social({
      provider: "google",
      callbackURL: import.meta.env.VITE_FRONTEND_URL!,
    });
  } catch (error) {
    console.error(error);
  }
};

function RouteComponent() {
  return (
    <div className="flex flex-col gap-8 pt-6 px-6">
      <ReturnLink to="/about" />
      <div className="flex flex-col gap-6 pt-4">
        <div className="mt-[10vh] flex flex-col items-center justify-center gap-6">
          <Card className="overflow-hidden p-0 bg-white dark:bg-card">
            <CardContent className="grid p-0 md:grid-cols-2">
              <form className="p-16 md:p-20 md:py-32">
                <div className="flex flex-col gap-6">
                  <div className="flex flex-col items-center text-center">
                    <h1 className="text-2xl font-bold">Welcome</h1>
                    <p className="text-muted-foreground text-balance">
                      Login to your Dr. SIEM account
                    </p>
                  </div>
                  <div className="grid grid-cols-1 gap-4">
                    <Button onClick={signInWithGoogle} asChild variant="outline">
                      <div className="flex cursor-pointer items-center justify-center gap-2 w-56">
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          viewBox="0 0 24 24"
                        >
                          <path
                            d="M12.48 10.92v3.28h7.84c-.24 1.84-.853 3.187-1.787 4.133-1.147 1.147-2.933 2.4-6.053 2.4-4.827 0-8.6-3.893-8.6-8.72s3.773-8.72 8.6-8.72c2.6 0 4.507 1.027 5.907 2.347l2.307-2.307C18.747 1.44 16.133 0 12.48 0 5.867 0 .307 5.387.307 12s5.56 12 12.173 12c3.573 0 6.267-1.173 8.373-3.36 2.16-2.16 2.84-5.213 2.84-7.667 0-.76-.053-1.467-.173-2.053H12.48z"
                            fill="currentColor"
                          />
                        </svg>
                        <span>Continue with Google</span>
                      </div>
                    </Button>
                  </div>
                </div>
              </form>
              <div className="bg-muted relative hidden md:block">
                <img
                  src="/loginImage.png"
                  alt="loginImage"
                  className="absolute size-full object-cover"
                />
              </div>
            </CardContent>
          </Card>
          <div className="text-muted-foreground hover:[&_a]:text-primary text-center text-xs text-balance [&_a]:underline [&_a]:underline-offset-4">
            By clicking continue, you agree to our{" "}
            <Link to="/">Terms of Service</Link> and{" "}
            <Link to="/">Privacy Policy</Link>.
          </div>
        </div>
      </div>
    </div>
  );
}
