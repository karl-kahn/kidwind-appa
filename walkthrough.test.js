// End-to-end walkthrough of Appa as Tim and Simon would experience it
const { test, expect } = require("@playwright/test");

const BASE = "http://localhost:3848";

test.describe("Appa walkthrough", () => {
  test("page loads and shows team roster", async ({ page }) => {
    await page.goto(BASE);

    // Header visible
    await expect(page.locator("header h1")).toHaveText("Hardy Hawks Appa");

    // Citation banner visible
    await expect(page.locator(".citation-banner")).toBeVisible();

    // Team members visible
    await expect(page.locator(".name-btn")).toHaveCount(18);

    // Check specific names exist
    await expect(page.locator("text=Tim")).toBeVisible();
    await expect(page.locator("text=Simon")).toBeVisible();
    await expect(page.locator("text=Caleb")).toBeVisible();
    await expect(page.locator("text=Coach Osman")).toBeVisible();

    // Role sections visible
    await expect(page.locator(".role-label")).toHaveCount(3);
  });

  test("clicking a name enters chat view", async ({ page }) => {
    await page.goto(BASE);

    // Click Tim
    await page.locator("button.name-btn", { hasText: "Tim" }).click();

    // Setup should be hidden, chat visible
    await expect(page.locator("#setup")).toHaveClass(/hidden/);
    await expect(page.locator("#chat-container")).toHaveClass(/active/);

    // Session started message
    await expect(page.locator(".message.system")).toContainText("Tim");
    await expect(page.locator(".message.system")).toContainText("parent");

    // Nav tabs visible
    await expect(page.locator(".nav-tabs")).toBeVisible();
    await expect(page.locator(".nav-tab", { hasText: "Chat" })).toBeVisible();
    await expect(page.locator(".nav-tab", { hasText: "Docs" })).toBeVisible();
    await expect(page.locator(".nav-tab", { hasText: "Activity" })).toBeVisible();

    // Input area visible
    await expect(page.locator("#chat-input")).toBeVisible();
    await expect(page.locator("#send-btn")).toBeVisible();
  });

  test("back button returns to name picker", async ({ page }) => {
    await page.goto(BASE);
    await page.locator("button.name-btn", { hasText: "Simon" }).click();
    await expect(page.locator("#chat-container")).toHaveClass(/active/);

    // Click back arrow
    await page.locator(".nav-tab", { hasText: "←" }).click();

    // Should be back at setup
    await expect(page.locator("#setup")).not.toHaveClass(/hidden/);
    await expect(page.locator("#chat-container")).not.toHaveClass(/active/);
  });

  test("sending a message shows thinking indicator then response", async ({ page }) => {
    test.setTimeout(120000);
    await page.goto(BASE);
    await page.locator("button.name-btn", { hasText: "Simon" }).click();

    // Type and send a message
    await page.fill("#chat-input", "What is wind?");
    await page.click("#send-btn");

    // User message appears
    await expect(page.locator(".message.user")).toContainText("What is wind?");

    // Thinking indicator appears
    await expect(page.locator(".message.assistant .content")).toContainText("Thinking...");

    // Send button disabled while waiting
    await expect(page.locator("#send-btn")).toBeDisabled();

    // Wait for actual response (up to 90 seconds)
    await expect(page.locator(".message.assistant .content")).not.toContainText("Thinking...", { timeout: 90000 });

    // Response should have real content
    const response = await page.locator(".message.assistant .content").textContent();
    expect(response.length).toBeGreaterThan(10);

    // Send button re-enabled
    await expect(page.locator("#send-btn")).toBeEnabled();
  });

  test("docs tab shows reference documents", async ({ page }) => {
    await page.goto(BASE);
    await page.locator("button.name-btn", { hasText: "Tim" }).click();

    // Click docs tab
    await page.locator(".nav-tab", { hasText: "Docs" }).click();

    // Should see doc list (wait for docs to load, count grows as docs are added)
    await expect(page.locator(".doc-item").first()).toBeVisible();
    await expect(page.locator(".doc-item", { hasText: "2026-World-KidWind-Challenge-Invite.pdf" })).toBeVisible();
    await expect(page.locator(".doc-item", { hasText: "worlds-2026-key-info.md" })).toBeVisible();

    // Click the markdown doc
    await page.locator(".doc-item", { hasText: "worlds-2026-key-info.md" }).click();

    // Doc content should appear
    await expect(page.locator("#doc-content")).toBeVisible();
    await expect(page.locator("#doc-content")).toContainText("World KidWind Challenge 2026");
  });

  test("activity tab shows sessions", async ({ page }) => {
    await page.goto(BASE);
    await page.locator("button.name-btn", { hasText: "Tim" }).click();

    // Click activity tab
    await page.locator(".nav-tab", { hasText: "Activity" }).click();

    // Should show activity view (may be empty or have sessions from other tests)
    await expect(page.locator("#activity-view")).toBeVisible();
  });

  test("API endpoints respond correctly", async ({ request }) => {
    // Team
    const team = await request.get(`${BASE}/api/team`);
    expect(team.ok()).toBeTruthy();
    const teamData = await team.json();
    expect(teamData.members).toHaveLength(18);

    // Docs
    const docs = await request.get(`${BASE}/api/docs`);
    expect(docs.ok()).toBeTruthy();
    const docsData = await docs.json();
    expect(docsData.length).toBeGreaterThan(0);

    // Activity
    const activity = await request.get(`${BASE}/api/activity`);
    expect(activity.ok()).toBeTruthy();

    // Individual doc
    const doc = await request.get(`${BASE}/api/docs/worlds-2026-key-info.md`);
    expect(doc.ok()).toBeTruthy();
    const text = await doc.text();
    expect(text).toContain("KidWind");
  });

  test("tasks CRUD", async ({ request }) => {
    // Create
    const create = await request.post(`${BASE}/api/tasks`, {
      data: { title: "Test task", assignee: "caleb", column: "backlog", notes: "from test" },
    });
    expect(create.ok()).toBeTruthy();
    const created = await create.json();
    expect(created.title).toBe("Test task");
    const id = created.id;

    // Read
    const list = await request.get(`${BASE}/api/tasks`);
    const tasks = await list.json();
    expect(tasks.tasks.some(t => t.id === id)).toBeTruthy();

    // Update
    const patch = await request.patch(`${BASE}/api/tasks/${id}`, {
      data: { column: "active" },
    });
    expect(patch.ok()).toBeTruthy();
    const patched = await patch.json();
    expect(patched.column).toBe("active");

    // Delete
    const del = await request.delete(`${BASE}/api/tasks/${id}`);
    expect(del.ok()).toBeTruthy();

    // Verify deleted
    const after = await request.get(`${BASE}/api/tasks`);
    const afterTasks = await after.json();
    expect(afterTasks.tasks.some(t => t.id === id)).toBeFalsy();
  });

  test("journal CRUD", async ({ request }) => {
    // Create
    const create = await request.post(`${BASE}/api/journal`, {
      data: { title: "Test entry", author: "simon", whatChanged: "tested something" },
    });
    expect(create.ok()).toBeTruthy();
    const created = await create.json();
    const id = created.id;

    // Update
    const patch = await request.patch(`${BASE}/api/journal/${id}`, {
      data: { whatLearned: "it worked" },
    });
    expect(patch.ok()).toBeTruthy();

    // Delete
    const del = await request.delete(`${BASE}/api/journal/${id}`);
    expect(del.ok()).toBeTruthy();
  });

  test("test-results CRUD", async ({ request }) => {
    // Create
    const create = await request.post(`${BASE}/api/test-results`, {
      data: { energy: 1.5, duration: 30, tester: "caleb", bladeCount: 3 },
    });
    expect(create.ok()).toBeTruthy();
    const created = await create.json();
    const id = created.id;

    // Update
    const patch = await request.patch(`${BASE}/api/test-results/${id}`, {
      data: { notes: "good run" },
    });
    expect(patch.ok()).toBeTruthy();

    // Delete
    const del = await request.delete(`${BASE}/api/test-results/${id}`);
    expect(del.ok()).toBeTruthy();
  });

  test("API error paths", async ({ request }) => {
    // 404 on nonexistent task
    const patch = await request.patch(`${BASE}/api/tasks/nonexistent-id`, {
      data: { column: "done" },
    });
    expect(patch.status()).toBe(404);

    // 404 on nonexistent journal entry
    const jPatch = await request.patch(`${BASE}/api/journal/nonexistent-id`, {
      data: { title: "nope" },
    });
    expect(jPatch.status()).toBe(404);

    // 404 on nonexistent test run
    const tPatch = await request.patch(`${BASE}/api/test-results/nonexistent-id`, {
      data: { notes: "nope" },
    });
    expect(tPatch.status()).toBe(404);

    // 404 on nonexistent doc
    const doc = await request.get(`${BASE}/api/docs/does-not-exist.md`);
    expect(doc.status()).toBe(404);
  });
});
