"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Building2, MailX } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";

import { FullPageLoader } from "@/components/feedback/full-page-loader";
import { Spinner } from "@/components/feedback/spinner";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { describeError, isApiError } from "@/lib/api/errors";
import { queryKeys } from "@/lib/api/query-keys";
import { acceptInvitation, getInvitation, joinOrganisation } from "../api";
import { useAuth } from "../auth-provider";
import { useLinkToken } from "../link-token";
import { AuthPanel, FormAlert } from "./auth-panel";
import { NewPasswordFields, newPasswordSchema } from "./new-password-fields";

const schema = z.intersection(z.object({ full_name: z.string().trim().min(2, "Enter your full name.").max(150) }), newPasswordSchema);
type Values = z.infer<typeof schema>;

const back = (
  <Link href="/sign-in" className="inline-flex items-center gap-1.5 text-foreground hover:underline">
    <ArrowLeft className="size-3.5" aria-hidden />
    Back to sign in
  </Link>
);

const loading = <FullPageLoader label="Loading your invitation" />;

/** Landing page for the emailed invitation link: /accept-invitation#token=… */
export function AcceptInvitation() {
  const token = useLinkToken();
  const invitation = useQuery({
    queryKey: ["invitation", token],
    queryFn: ({ signal }) => getInvitation(token!, signal),
    enabled: Boolean(token),
    retry: false,
  });

  if (token === null) return loading;
  if (!token || (isApiError(invitation.error) && [400, 404, 410].includes(invitation.error.status))) {
    return (
      <AuthPanel title="This invitation can't be used" footer={back}>
        <div className="flex gap-3">
          <MailX className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden />
          <p className="text-body text-muted-foreground">
            It may have expired, been withdrawn or already been accepted. Ask the person who invited you to send a new one.
          </p>
        </div>
      </AuthPanel>
    );
  }
  if (invitation.isError) {
    return (
      <AuthPanel title="Something went wrong" footer={back}>
        <FormAlert>{describeError(invitation.error)}</FormAlert>
        <Button variant="outline" className="mt-4 w-full" onClick={() => invitation.refetch()}>
          Try again
        </Button>
      </AuthPanel>
    );
  }
  if (!invitation.data) return loading;

  const inv = invitation.data;
  const intro = (
    <div className="mb-6 flex items-start gap-3 rounded-lg bg-primary-subtle px-3 py-3">
      <Building2 className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
      <p className="text-body">
        <span className="font-medium">{inv.invited_by}</span> invited you to join <span className="font-medium">{inv.organisation_name}</span> as{" "}
        <span className="font-medium">{inv.role_name}</span>.
      </p>
    </div>
  );

  if (inv.account_exists) {
    return <JoinWithAccount token={token} email={inv.email} intro={intro} />;
  }

  return <CreateAccountForm token={token} email={inv.email} name={inv.full_name ?? ""} intro={intro} />;
}

function JoinWithAccount({ token, email, intro }: { token: string; email: string; intro: React.ReactNode }) {
  const { status, user, signOut } = useAuth();
  const router = useRouter();
  const queryClient = useQueryClient();
  const join = useMutation({
    mutationFn: () => joinOrganisation(token),
    onSuccess: ({ slug }) => {
      queryClient.removeQueries({ queryKey: queryKeys.me.memberships() });
      router.replace(`/${slug}/overview`);
    },
  });

  // Until the session is known, "Sign in to accept" could be wrong.
  if (status === "loading") return loading;
  if (status === "authenticated" && user?.email.toLowerCase() === email.toLowerCase()) {
    return (
      <AuthPanel title="Join your team" description={`Signed in as ${email}.`}>
        {intro}
        {join.isError && <FormAlert className="mb-4">{describeError(join.error)}</FormAlert>}
        <Button size="lg" className="w-full" onClick={() => join.mutate()} disabled={join.isPending || join.isSuccess}>
          {join.isPending && <Spinner size={16} className="text-current" />}
          Accept and join
        </Button>
      </AuthPanel>
    );
  }
  const here = encodeURIComponent(`/accept-invitation?token=${encodeURIComponent(token)}`);
  return (
    <AuthPanel title="Join your team" description={`Sign in as ${email} to accept.`} footer={back}>
      {intro}
      {status === "authenticated" && user ? (
        <>
          <FormAlert tone="info" className="mb-4">
            You&apos;re signed in as {user.email}. Sign out first, then sign in as {email}.
          </FormAlert>
          <Button size="lg" className="w-full" onClick={() => signOut()}>
            Sign out
          </Button>
        </>
      ) : (
        <Button asChild size="lg" className="w-full">
          <Link href={`/sign-in?next=${here}`}>Sign in to accept</Link>
        </Button>
      )}
    </AuthPanel>
  );
}

function CreateAccountForm({ token, email, name, intro }: { token: string; email: string; name: string; intro: React.ReactNode }) {
  const router = useRouter();
  const { startSession } = useAuth();
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { full_name: name, password: "", confirm: "" } });

  async function onSubmit(values: Values) {
    setFormError(null);
    try {
      const session = await acceptInvitation({ token, full_name: values.full_name, password: values.password });
      if (session?.access) {
        await startSession(session.access);
        router.replace("/select-organisation");
      } else router.replace("/sign-in?reason=invitation_accepted");
    } catch (error) {
      const fe = isApiError(error) ? error.fieldErrors : [];
      const pw = fe.find((f) => f.field === "password");
      if (pw) form.setError("password", { message: pw.message });
      else setFormError(describeError(error));
    }
  }

  return (
    <AuthPanel title="Choose your password" description="You'll sign in to Tillfree with this email and your own password from now on." footer={back}>
      {intro}
      <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
        <FieldGroup className="gap-5">
          {formError && <FormAlert>{formError}</FormAlert>}
          <Field>
            <FieldLabel htmlFor="invite-email">Email</FieldLabel>
            <Input id="invite-email" value={email} readOnly disabled className="h-9" />
          </Field>
          <Controller
            name="full_name"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="full-name">Full name</FieldLabel>
                <Input {...field} id="full-name" autoComplete="name" autoFocus aria-invalid={fieldState.invalid} className="h-9" />
                <FieldError errors={[fieldState.error]} />
              </Field>
            )}
          />
          <NewPasswordFields control={form.control} />
          <Button type="submit" size="lg" className="w-full" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting && <Spinner size={16} className="text-current" />}
            Create account and join
          </Button>
        </FieldGroup>
      </form>
    </AuthPanel>
  );
}
