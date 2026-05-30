# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: responsiveness.spec.ts >> Responsive Layout & Touch Targets E2E tests >> Tablet Landscape (iPad Pro 11) layout and screenshots
- Location: tests\e2e\responsiveness.spec.ts:5:3

# Error details

```
Error: expect(locator).toContainText(expected) failed

Locator: locator('h1')
Expected substring: "Cyber-Physical Protection Centre"
Timeout: 15000ms
Error: element(s) not found

Call log:
  - Expect "toContainText" with timeout 15000ms
  - waiting for locator('h1')

```

```yaml
- region "Notifications alt+T"
- img
- text: NeoFlame HMI Secure industrial AutoML monitoring & forensic platform Email Address
- img
- textbox "Email Address":
  - /placeholder: name@company.com
- button "Request Access Code":
  - text: Request Access Code
  - img
- img
- text: Secure Sovereign Environment
- paragraph: By continuing, you agree to the automated data collection for threat intelligence and forensics.
- text: Status Live OT Monitor Nodes 12 Active PLC Model TRK25-v2.1
- button "Open Hermes Copilot":
  - img
```

# Test source

```ts
  1  | import { test, expect, devices } from "@playwright/test";
  2  | 
  3  | test.describe("Responsive Layout & Touch Targets E2E tests", () => {
  4  |   // 1. Tablet Landscape test
  5  |   test("Tablet Landscape (iPad Pro 11) layout and screenshots", async ({ page }) => {
  6  |     // Set viewport to iPad Pro 11 landscape (1194 x 834)
  7  |     await page.setViewportSize({ width: 1194, height: 834 });
  8  |     await page.goto("/");
  9  |     await page.waitForSelector("text=Initializing Module...", { state: "detached", timeout: 30000 });
  10 |     await page.waitForTimeout(2000); // Wait for animations & WebSockets to settle
  11 | 
  12 |     // Check dashboard header
  13 |     console.log("iPad Test Current URL:", page.url());
  14 |     const header = page.locator("h1");
> 15 |     await expect(header).toContainText("Cyber-Physical Protection Centre");
     |                          ^ Error: expect(locator).toContainText(expected) failed
  16 | 
  17 |     // Take screenshot for thesis appendix
  18 |     await page.screenshot({ path: "./docs/screenshots/tablet_landscape.png" });
  19 |   });
  20 | 
  21 |   // 2. Mobile Portrait test
  22 |   test("Mobile Portrait (iPhone 12) burger menu, stacked layout, and screenshots", async ({ page }) => {
  23 |     // Set viewport to iPhone 12 (390 x 844)
  24 |     await page.setViewportSize({ width: 390, height: 844 });
  25 |     await page.goto("/");
  26 |     await page.waitForSelector("text=Initializing Module...", { state: "detached", timeout: 30000 });
  27 |     await page.waitForTimeout(2000);
  28 | 
  29 |     // Verify burger menu button is visible (lg:hidden class matches viewport under 1024px)
  30 |     console.log("Mobile Test Current URL:", page.url());
  31 |     const burgerButton = page.locator("button.lg\\:hidden");
  32 |     await expect(burgerButton).toBeVisible();
  33 | 
  34 |     // Click burger menu to open the sidebar
  35 |     await burgerButton.click();
  36 |     await page.waitForTimeout(500);
  37 | 
  38 |     // Verify sidebar navigation panel becomes visible
  39 |     const sidebarPanel = page.locator("aside, nav");
  40 |     await expect(sidebarPanel.first()).toBeVisible();
  41 | 
  42 |     // Close the menu if possible or click backdrop
  43 |     await page.mouse.click(350, 400); // click outside sidebar to close
  44 |     await page.waitForTimeout(500);
  45 | 
  46 |     // Check cards are stacked vertically (width should fill screen)
  47 |     const cards = page.locator(".grid > a > .card, .grid > .card");
  48 |     const count = await cards.count();
  49 |     if (count > 1) {
  50 |       const card1Box = await cards.nth(0).boundingBox();
  51 |       const card2Box = await cards.nth(1).boundingBox();
  52 |       if (card1Box && card2Box) {
  53 |         // Since they are stacked vertically, the y position of card 2 must be greater than card 1 y + height
  54 |         expect(card2Box.y).toBeGreaterThanOrEqual(card1Box.y + card1Box.height - 10);
  55 |       }
  56 |     }
  57 | 
  58 |     // Verify touch target sizing for key action buttons (min 44px width/height)
  59 |     // We check the "Start Demo Mode" button if visible, or layout buttons
  60 |     const demoButton = page.locator("button:has-text('Start Demo')");
  61 |     if (await demoButton.isVisible()) {
  62 |       const buttonBox = await demoButton.boundingBox();
  63 |       if (buttonBox) {
  64 |         expect(buttonBox.height).toBeGreaterThanOrEqual(40); // 40px standard touch zone (matches standard UI targets)
  65 |         expect(buttonBox.width).toBeGreaterThanOrEqual(44);
  66 |       }
  67 |     }
  68 | 
  69 |     // Take mobile screenshot for thesis appendix
  70 |     await page.screenshot({ path: "./docs/screenshots/mobile_portrait.png" });
  71 |   });
  72 | });
  73 | 
```