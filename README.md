# Kinetic Alembic

**Kinetic Alembic** is a space-themed, physics-driven distillation game built with HTML5 Canvas, CSS3, and Vanilla JavaScript. Operate an orbital alchemical observatory's **momentum-crank mechanism** to heat flasks, guide vapor through condenser coils, manage changing wind conditions, and collect **pure elixirs** across moving magnetic conveyor lanes.

## Features

- **Momentum-Crank Mechanism:** Build angular velocity and inertia with `A`/`D`, arrow keys, or touch controls.
- **Condensation System:** Press `Space` or click **Condense** once momentum reaches `35%+` to distill vapor into elixir drops.
- **Heat Management:** Balance flask temperature inside the optimal sweet spot (`40% – 75%`) without hitting overheat lockout or critical thermal failure (`100%`).
- **Wind & Gust Lulls:** Dynamic wind conditions (`steady`, `swirl`, `gust`, `lull`) affect vapor drift, conveyor speed, and momentum decay in Level 2.
- **3rd-Activation Conveyor Reversal:** Every 3rd condensation activation reverses conveyor flow directions with visual notifications.
- **Two Levels:**
  - **Level 1 (Tutorial):** Single steady conveyor lane, collect **3 pure elixirs** in **90s**, guided step-by-step hints.
  - **Level 2 (Mastery):** Dual counter-flowing conveyor lanes, collect **5 pure elixirs** in **75s**, tighter **75%** heat limit, and active lane switching.
- **Procedural Web Audio:** Built-in sound effects for cranking, condensation, collection, and level completion with a live sound toggle.
- **Responsive & Touch-Friendly:** Optimized for desktop, tablet, and mobile with on-screen touch controls.

## Controls

| Action | Keyboard | Touch / Mouse |
| :--- | :--- | :--- |
| Crank Clockwise (Build Momentum) | `D` or `→` | Hold **Crank →** |
| Reverse / Brake Crank | `A` or `←` | Hold **← Reverse** |
| Trigger Condensation | `Space` | Click/Tap **Condense** |
| Switch Conveyor Lane (Level 2) | `W` / `↑` or `S` / `↓` | Tap **Switch Lane** |
| Advance to Level 2 (after Level 1 win) | `Enter` | Click **Next Level** |
| Restart Level | `R` | Click **Restart** / **Play Again** |

## Project Structure

```text
Kinetic Alembic/
├── index.html      # Game layout, canvas, HUD, start/end modals, touch controls
├── styles.css      # Space-themed UI, glowing cyan/purple styling, responsive layout
├── src/
│   └── main.js     # Canvas renderer, physics, audio, levels, collision, game loop
└── README.md       # Project documentation
```

## Running Locally

Open `index.html` directly in any modern browser, or serve the folder using VS Code **Live Server** (recommended for ES modules).

## GitHub Pages

Once pushed to GitHub:
1. Go to **Settings → Pages** in your repository.
2. Under **Build and deployment**, select **Deploy from a branch**.
3. Choose branch `main` and folder `/ (root)`, then click **Save**.
4. Your live game URL will be: `https://gsudheksha6-png.github.io/Kinetic-Alembic/`
