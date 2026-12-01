import { expect, test, type Page } from "@playwright/test";

const square = (page: Page, id: string) => page.getByTestId(`square-${id}`);

async function move(page: Page, from: string, to: string) {
  await square(page, from).click();
  await square(page, to).click();
}

async function openFinalPractice(page: Page, finalStep: number, totalSteps: number) {
  await page.getByTestId("walkthrough-voice-toggle").click();
  await page.getByTestId("walkthrough-play").click();
  await page.getByTestId("walkthrough-pause").click();
  for (let step = 1; step <= finalStep; step++) {
    await page.getByTestId("walkthrough-next").click();
    await expect(page.getByTestId("walkthrough-progress")).toHaveText(`Step ${step + 1} of ${totalSteps}`);
  }
  await page.getByTestId("walkthrough-play").click();
  await expect(page.getByTestId("walkthrough-quiz")).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => {
    const canvas = HTMLCanvasElement.prototype as unknown as {
      getContext: (type: string, ...args: unknown[]) => unknown;
    };
    const getContext = canvas.getContext;
    canvas.getContext = function (type, ...args) {
      if (type === "webgl" || type === "webgl2" || type === "experimental-webgl") return null;
      return getContext.call(this, type, ...args);
    };
  });

  // Academy browser checks are offline: never reach PocketBase or another host.
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== "http://localhost:3000") {
      await route.abort();
      return;
    }
    if (url.pathname.startsWith("/api/")) {
      await route.fulfill({ status: 503, contentType: "application/json", body: '{"detail":"offline test"}' });
      return;
    }
    await route.continue();
  });
});

test("requires successful lesson and puzzle practice before unlocking the next item", async ({ page }) => {
  await page.goto("/academy");
  await expect(page.getByTestId("academy-item-c1-l1")).toBeVisible();
  await expect(page.getByTestId("academy-item-c1-p1-locked")).toBeVisible();
  await expect(page.getByTestId("academy-item-c1-l2-locked")).toBeVisible();

  // A direct URL gets the same gate as a locked Academy card.
  await page.goto("/academy/c1-p1");
  await expect(page.getByTestId("academy-item-locked")).toBeVisible();
  await page.goto("/academy/c1-l1");
  await expect(page.getByTestId("complete-lesson-button")).toHaveCount(0);

  await openFinalPractice(page, 4, 5);
  await move(page, "a1", "b2"); // illegal rook move
  await expect(page.getByTestId("next-item-locked")).toBeVisible();
  await move(page, "a1", "a2"); // legal, but not the required mate
  await expect(page.getByText(/isn't the move we're looking for/)).toBeVisible();
  await expect(page.getByTestId("next-item-button")).toHaveCount(0);
  await move(page, "a1", "a3"); // retry receives the authored hint
  await expect(page.getByText(/Hint: The Rook needs to travel/)).toBeVisible();
  await expect(page.getByTestId("next-item-button")).toHaveCount(0);

  await move(page, "a1", "a8");
  await expect(page.getByTestId("next-item-button")).toBeVisible({ timeout: 10_000 });
  await expect(page.getByTestId("academy-item-title")).toHaveText("Check, Checkmate & Stalemate");
  await page.evaluate(() => {
    window.history.pushState({}, "", "/academy/c1-l2");
    window.dispatchEvent(new PopStateEvent("popstate"));
  });
  await expect(page.getByTestId("academy-item-locked")).toBeVisible();
  await page.goBack();
  await expect(page.getByTestId("academy-item-title")).toHaveText("Check, Checkmate & Stalemate");

  // Previously completed items remain available for review during this visit.
  await page.getByTestId("back-to-academy").click();
  await page.getByTestId("academy-item-c1-l1").click();
  await expect(page.getByText("Completed", { exact: true })).toBeVisible();
  await page.getByTestId("next-item-button").click();
  await expect(page.getByTestId("academy-item-title")).toHaveText("The Back Rank");

  await move(page, "a1", "b2"); // illegal puzzle move
  await expect(page.getByTestId("puzzle-solved")).toHaveCount(0);
  await move(page, "a1", "a2"); // wrong legal move
  await expect(page.getByText(/isn't it — try again/)).toBeVisible();
  await expect(page.getByTestId("next-item-button")).toHaveCount(0);
  await move(page, "a1", "a8");
  await expect(page.getByTestId("puzzle-solved")).toBeVisible();
  await expect(page.getByTestId("next-item-button")).toBeVisible();

  // The following lesson remains locked until that puzzle is passed.
  await page.getByTestId("next-item-button").click();
  await expect(page.getByTestId("academy-item-locked")).toHaveCount(0);
  await expect(page.getByTestId("academy-item-title")).toHaveText("Opening Principles");

  // Guest progress is intentionally visit-only; a refresh does not invent persistence.
  await page.reload();
  await expect(page.getByTestId("academy-item-locked")).toBeVisible();
  await page.goto("/academy/c1-l1");
  await expect(page.getByTestId("academy-item-locked")).toHaveCount(0);
  await expect(page.getByText("Completed", { exact: true })).toHaveCount(0);
});
