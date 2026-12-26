import { expect, type APIRequestContext, type Page } from "@playwright/test";
import { firebaseConfig } from "../src/lib/firebase-config";
import { waitForSaved } from "./app-ready";

/** Signs in a new account on the local Firebase emulators and gives it the reviewer claim. Returns its UID. */
export async function signInReviewer(page: Page, request: APIRequestContext, project: string): Promise<string> {
  const name = `rv_${project}_${crypto.randomUUID().slice(0, 6)}`;
  // The Google popup has its own spec (auth-sync); here the emulator's session is stored directly.
  const response = await request.post(
    "http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithIdp?key=demo",
    {
      data: {
        postBody: `providerId=google.com&id_token=${encodeURIComponent(
          JSON.stringify({ sub: name, email: `${name}@example.test`, email_verified: true, name: "Reviewer fixture" }),
        )}`,
        requestUri: "http://127.0.0.1:5174",
        returnSecureToken: true,
      },
    },
  );
  expect(response.ok()).toBe(true);
  const identity = await response.json();
  await page.goto("/settings");
  await page.evaluate(({ key, user }) => localStorage.setItem(key, JSON.stringify(user)), {
    key: `firebase:authUser:${firebaseConfig.apiKey}:vocab-web-next`,
    user: {
      uid: identity.localId,
      email: identity.email,
      emailVerified: true,
      displayName: "Reviewer fixture",
      isAnonymous: false,
      providerData: [],
      stsTokenManager: {
        refreshToken: identity.refreshToken,
        accessToken: identity.idToken,
        expirationTime: Date.now() + 3_600_000,
      },
      createdAt: String(Date.now()),
      lastLoginAt: String(Date.now()),
      apiKey: firebaseConfig.apiKey,
      appName: "vocab-web-next",
    },
  });
  await page.reload();
  await page.getByRole("textbox", { name: "Username", exact: true }).fill(name);
  await page.getByRole("button", { name: "Tạo tài khoản", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Chọn username", exact: true })).toHaveCount(0);
  await page.goto("/admin#content");
  await expect(
    page.getByText("Khu vực này dành cho tài khoản được cấp quyền kiểm tra nội dung.", { exact: true }),
  ).toBeVisible();
  const grant = await request.post(
    "http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/projects/demo-vocab-sync/accounts:update",
    {
      headers: { Authorization: "Bearer owner" },
      data: { localId: identity.localId, customAttributes: JSON.stringify({ contentReviewer: true }) },
    },
  );
  expect(grant.ok()).toBe(true);
  await waitForSaved(page);
  await page.reload();
  return identity.localId;
}
