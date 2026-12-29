import { RequireConfirmedEmail } from "@/features/authentication/components/require-confirmed-email";
import { RequireAuth } from "@/features/authentication/require-auth";
import { OnboardingProvider } from "@/features/onboarding/onboarding-provider";

export default function OnboardingLayout({ children }: LayoutProps<"/onboarding">) {
  return (
    <RequireAuth>
      <RequireConfirmedEmail>
        <OnboardingProvider>{children}</OnboardingProvider>
      </RequireConfirmedEmail>
    </RequireAuth>
  );
}
