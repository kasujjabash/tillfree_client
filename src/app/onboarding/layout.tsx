import { RequireAuth } from "@/features/authentication/require-auth";
import { OnboardingProvider } from "@/features/onboarding/onboarding-provider";

export default function OnboardingLayout({ children }: LayoutProps<"/onboarding">) {
  return (
    <RequireAuth>
      <OnboardingProvider>{children}</OnboardingProvider>
    </RequireAuth>
  );
}
