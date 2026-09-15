const Privacy = () => {
  return (
    <main className="mx-auto max-w-3xl px-5 py-12">
      <h1 className="text-3xl font-bold">Privacy Policy</h1>
      <p className="mt-2 text-sm text-muted-foreground">Last updated: 15 September 2026</p>

      <section className="mt-8 space-y-3">
        <h2 className="text-xl font-semibold">Who we are</h2>
        <p className="text-sm leading-relaxed text-muted-foreground">
          plus is a social app that lets people share posts, photos, videos, stories and messages.
          For any privacy question, contact us at{" "}
          <a className="text-primary underline" href="mailto:benavery054@gmail.com">
            benavery054@gmail.com
          </a>
          .
        </p>
      </section>

      <section className="mt-8 space-y-3">
        <h2 className="text-xl font-semibold">Information we collect</h2>
        <ul className="list-disc space-y-1 pl-5 text-sm leading-relaxed text-muted-foreground">
          <li>Account details: email address or phone number, handle, display name and profile photo.</li>
          <li>Content you create: posts, comments, photos, videos, stories, messages and reactions.</li>
          <li>Preferences: theme, pinned cards and chat background.</li>
          <li>Basic technical data needed to keep the service running and secure.</li>
        </ul>
      </section>

      <section className="mt-8 space-y-3">
        <h2 className="text-xl font-semibold">How we use it</h2>
        <p className="text-sm leading-relaxed text-muted-foreground">
          We use your information to create and secure your account, show your content to the people
          you share it with, deliver messages and notifications, and improve the app. We do not sell
          your personal information.
        </p>
      </section>

      <section className="mt-8 space-y-3">
        <h2 className="text-xl font-semibold">Sharing</h2>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Content you post is visible to other users according to where you post it. We share data
          with service providers that host the app, store files and provide sign-in, only so they can
          run these features on our behalf, and when required by law.
        </p>
      </section>

      <section className="mt-8 space-y-3">
        <h2 className="text-xl font-semibold">Your choices</h2>
        <p className="text-sm leading-relaxed text-muted-foreground">
          You can edit your profile, change or remove your profile photo, delete content you posted,
          and request deletion of your account and associated data by emailing{" "}
          <a className="text-primary underline" href="mailto:benavery054@gmail.com">
            benavery054@gmail.com
          </a>
          .
        </p>
      </section>

      <section className="mt-8 space-y-3">
        <h2 className="text-xl font-semibold">Children</h2>
        <p className="text-sm leading-relaxed text-muted-foreground">
          plus is not intended for children under 13, and we do not knowingly collect their data.
        </p>
      </section>

      <section className="mt-8 space-y-3">
        <h2 className="text-xl font-semibold">Changes</h2>
        <p className="text-sm leading-relaxed text-muted-foreground">
          If this policy changes, we will update this page and the date above.
        </p>
      </section>
    </main>
  );
};

export default Privacy;
