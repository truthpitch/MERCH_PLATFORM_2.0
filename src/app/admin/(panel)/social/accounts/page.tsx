import { Card, PageTitle, SavedNotice } from "@/components/admin/Card";
import { smallButtonClass } from "@/components/admin/styles";
import { ConfirmButton } from "@/components/admin/ui";
import { prisma } from "@/lib/db";
import { isTokenKeyConfigured } from "@/lib/social/crypto";
import { instagramAppConfig } from "@/lib/social/instagram";
import { redirectUri } from "@/lib/social/oauth";
import { threadsAppConfig } from "@/lib/social/threads";
import { accountState, type AccountState } from "@/lib/social/engine";
import { isSocialMock } from "@/lib/social/mock";
import { formatAmsterdam } from "@/lib/social/time";
import { PLATFORMS, PLATFORM_LABEL, type Platform } from "@/lib/social/types";
import { connectMockAccountAction, disconnectSocialAccountAction } from "../../../social-actions";
import { PlatformIcon } from "@/components/SocialIcons";

const STATE: Record<AccountState, { label: string; style: string }> = {
  connected: { label: "Connected", style: "bg-black text-white" },
  expiring: { label: "Expiring soon", style: "border border-black text-black" },
  expired: { label: "Expired", style: "bg-red-700 text-white" },
};

const DONE: Record<string, string> = {
  connected: "Account connected.",
  disconnected: "Account disconnected. Its token has been deleted.",
};

const ABOUT: Record<Platform, string> = {
  INSTAGRAM: "Needs an Instagram Business or Creator account in your Meta business portfolio. No Facebook Page required.",
  THREADS: "Your Threads profile. Text posts and posts with one image.",
};

export default async function SocialAccounts({ searchParams }: { searchParams: Promise<{ done?: string; error?: string }> }) {
  const sp = await searchParams;
  const accounts = await prisma.socialAccount.findMany({ orderBy: { createdAt: "asc" } });
  const mock = isSocialMock();
  const keyOk = isTokenKeyConfigured();
  // Real (OAuth) connections per platform.
  const live: Record<Platform, { configured: boolean; connectHref: string | null; envNames: string }> = {
    INSTAGRAM: { configured: Boolean(instagramAppConfig()), connectHref: "/admin/social/connect/instagram", envNames: "INSTAGRAM_APP_ID, INSTAGRAM_APP_SECRET and INSTAGRAM_CONFIG_ID" },
    THREADS: { configured: Boolean(threadsAppConfig()), connectHref: "/admin/social/connect/threads", envNames: "THREADS_APP_ID and THREADS_APP_SECRET" },
  };
  const errorText = sp.error && sp.error !== "key" ? sp.error.slice(0, 300) : "";

  return (
    <>
      <PageTitle
        title="Social accounts"
        description="Connect the Instagram and Threads accounts you want to post to. Instagram access doesn't expire; Threads access is renewed automatically every ~60 days by the cron job."
      />
      <SavedNotice show={Boolean(sp.done && DONE[sp.done])}>{sp.done ? DONE[sp.done] : ""}</SavedNotice>
      {errorText && (
        <p role="alert" className="mb-6 border border-black bg-neutral-100 px-4 py-3 text-sm text-black">
          {errorText}
        </p>
      )}
      {(!keyOk || sp.error === "key") && (
        <p className="mb-6 border border-black bg-white px-4 py-3 text-sm text-black">
          <strong>SOCIAL_TOKEN_KEY is not set.</strong> Add it to the server&apos;s environment variables before connecting accounts (see SETUP.md).
        </p>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        {PLATFORMS.map((platform) => {
          const list = accounts.filter((a) => a.platform === platform);
          return (
            <Card key={platform} title={PLATFORM_LABEL[platform]}>
              <p className="mb-4 flex items-start gap-2 text-sm text-neutral-600">
                <PlatformIcon platform={platform} className="mt-0.5 h-5 w-5 text-black" />
                <span>{ABOUT[platform]}</span>
              </p>
              {list.length === 0 && <p className="mb-4 text-sm text-neutral-500">Not connected.</p>}
              <ul className="mb-4 divide-y divide-neutral-200">
                {list.map((a) => {
                  const s = STATE[accountState(a.expiresAt)];
                  return (
                    <li key={a.id} className="py-3 first:pt-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium text-black">@{a.username || a.externalUserId}</span>
                        <span className={`px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider ${s.style}`}>{s.label}</span>
                      </div>
                      <p className="mt-1 text-xs text-neutral-500">
                        {a.expiresAt ? `Access valid until ${formatAmsterdam(a.expiresAt)}` : "Access doesn't expire"} · connected {formatAmsterdam(a.createdAt)}
                      </p>
                      {a.lastRefreshError && <p className="mt-1 text-xs text-red-700">Last renewal failed: {a.lastRefreshError}</p>}
                      <div className="mt-2 flex flex-wrap gap-2">
                        {mock ? (
                          <form action={connectMockAccountAction}>
                            <input type="hidden" name="platform" value={platform} />
                            <button className={smallButtonClass}>Reconnect</button>
                          </form>
                        ) : (
                          live[platform].configured &&
                          live[platform].connectHref && (
                            // A plain link: the browser must really go to Instagram (no client-side navigation).
                            <a href={live[platform].connectHref!} className={smallButtonClass}>
                              Reconnect
                            </a>
                          )
                        )}
                        <form action={disconnectSocialAccountAction}>
                          <input type="hidden" name="id" value={a.id} />
                          <ConfirmButton
                            className={smallButtonClass}
                            message={`Disconnect @${a.username}? Scheduled posts for this account won't be posted (they'll show as failed).`}
                          >
                            Disconnect
                          </ConfirmButton>
                        </form>
                      </div>
                    </li>
                  );
                })}
              </ul>
              {mock ? (
                list.length === 0 && (
                  <form action={connectMockAccountAction}>
                    <input type="hidden" name="platform" value={platform} />
                    <button className="bg-black px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800">Connect test account</button>
                  </form>
                )
              ) : live[platform].connectHref === null ? (
                <p className="text-xs text-neutral-500">Connecting a real {PLATFORM_LABEL[platform]} account comes in the next step.</p>
              ) : !live[platform].configured ? (
                <p className="text-xs text-neutral-500">
                  To connect, first set {live[platform].envNames} on the server (see SETUP.md), then restart the app.
                </p>
              ) : (
                <div>
                  {list.length === 0 && (
                    <a href={live[platform].connectHref!} className="inline-block bg-black px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800">
                      Connect {PLATFORM_LABEL[platform]}
                    </a>
                  )}
                  <p className="mt-3 break-all text-xs text-neutral-500">
                    Redirect address for the Meta app: <code className="text-neutral-700">{redirectUri(platform)}</code>
                  </p>
                  {/* Lets the admin check which settings the live server really uses, without showing the secret. */}
                  {(() => {
                    const cfg = platform === "INSTAGRAM" ? instagramAppConfig() : threadsAppConfig();
                    if (!cfg) return null;
                    return (
                      <p className="mt-1 break-all text-xs text-neutral-500">
                        Server uses app ID <code className="text-neutral-700">{cfg.appId}</code> · secret ending in{" "}
                        <code className="text-neutral-700">…{cfg.appSecret.slice(-4)}</code> ({cfg.appSecret.length} characters)
                      </p>
                    );
                  })()}
                </div>
              )}
            </Card>
          );
        })}
      </div>
    </>
  );
}
