import pygame
from collections import deque

pygame.init()

# ---------------- WINDOW ----------------
WIDTH, HEIGHT = 1180, 760
screen = pygame.display.set_mode((WIDTH, HEIGHT))
pygame.display.set_caption("SafePath | Intelligent Evacuation System")
clock = pygame.time.Clock()

# ---------------- COLOURS ----------------
BG = (239, 244, 249)
NAVY = (25, 42, 65)
WHITE = (255, 255, 255)
FLOOR = (226, 235, 241)
GRID = (207, 219, 228)
WALL = (67, 82, 101)
GREEN = (32, 165, 105)
RED = (220, 65, 70)
BLUE = (48, 115, 205)
YELLOW = (247, 183, 55)
ORANGE = (230, 130, 45)
PURPLE = (145, 90, 190)
GREY = (110, 125, 140)

font = pygame.font.SysFont("Arial", 17)
small = pygame.font.SysFont("Arial", 14)
large = pygame.font.SysFont("Arial", 29, bold=True)
medium = pygame.font.SysFont("Arial", 21, bold=True)

# ---------------- BUILDING ----------------
ROWS, COLS = 12, 18
CELL = 40
OX, OY = 42, 150

EXIT_A = (5, 0)
EXIT_B = (5, 17)

# Interior walls with openings
walls = set()

for r in range(1, 10):
    if r not in (3, 7):
        walls.add((r, 5))

for c in range(7, 16):
    if c not in (9, 13):
        walls.add((4, c))

for r in range(6, 11):
    if r != 8:
        walls.add((r, 12))

# Stair locations
stairs = {(2, 9), (8, 9), (9, 14)}

blocked_a = False
blocked_b = False
running = True
active = False
message = "System ready. Start an emergency drill."

# ---------------- PEOPLE ----------------
people = [
    {"name": "Student 1", "start": (2, 2),
     "pos": (2, 2), "color": BLUE, "wheelchair": False},

    {"name": "Student 2", "start": (2, 14),
     "pos": (2, 14), "color": ORANGE, "wheelchair": False},

    {"name": "Student 3", "start": (9, 2),
     "pos": (9, 2), "color": PURPLE, "wheelchair": False},

    {"name": "Student 4", "start": (9, 8),
     "pos": (9, 8), "color": RED, "wheelchair": False},

    {"name": "Wheelchair User", "start": (9, 15),
     "pos": (9, 15), "color": GREEN, "wheelchair": True}
]

# ---------------- BUTTONS ----------------
start_btn = pygame.Rect(42, 685, 170, 48)
reset_btn = pygame.Rect(225, 685, 145, 48)
exit_a_btn = pygame.Rect(383, 685, 175, 48)
exit_b_btn = pygame.Rect(571, 685, 175, 48)


def find_path(start, wheelchair=False):
    """Breadth First Search for a safe available exit."""

    queue = deque([(start, [start])])
    visited = {start}

    while queue:
        current, route = queue.popleft()

        if current == EXIT_A and not blocked_a:
            return route

        if current == EXIT_B and not blocked_b:
            return route

        r, c = current

        neighbours = [
            (r - 1, c),
            (r + 1, c),
            (r, c - 1),
            (r, c + 1)
        ]

        for nr, nc in neighbours:
            cell = (nr, nc)

            if not (0 <= nr < ROWS and 0 <= nc < COLS):
                continue

            if cell in visited or cell in walls:
                continue

            if wheelchair and cell in stairs:
                continue

            visited.add(cell)
            queue.append((cell, route + [cell]))

    return []


def calculate_routes():
    for person in people:
        if person["evacuated"]:
            continue

        person["path"] = find_path(
            person["pos"], person["wheelchair"]
        )
        person["index"] = 0


def start_drill():
    global active, message

    for person in people:
        person["evacuated"] = False
        person["pos"] = person["start"]
        person["index"] = 0
        person["path"] = []

    calculate_routes()
    active = True
    message = "EMERGENCY DRILL ACTIVE - Routes calculated."


def reset_drill():
    global active, message

    active = False

    for person in people:
        person["pos"] = person["start"]
        person["evacuated"] = False
        person["path"] = []
        person["index"] = 0

    message = "System reset. Ready for another drill."


def replan_routes():
    global message

    calculate_routes()
    message = "Exit status changed. Routes recalculated!"


def draw_text(text, x, y, color=NAVY, selected_font=font):
    image = selected_font.render(text, True, color)
    screen.blit(image, (x, y))


def draw_button(rect, text, color):
    pygame.draw.rect(screen, color, rect, border_radius=9)
    image = font.render(text, True, WHITE)
    screen.blit(image, image.get_rect(center=rect.center))


# ---------------- DRAW BUILDING ----------------
def draw_map():

    for r in range(ROWS):
        for c in range(COLS):

            x = OX + c * CELL
            y = OY + r * CELL
            cell = (r, c)

            color = FLOOR

            if cell in walls:
                color = WALL

            elif cell in stairs:
                color = BLUE

            elif cell == EXIT_A:
                color = RED if blocked_a else GREEN

            elif cell == EXIT_B:
                color = RED if blocked_b else GREEN

            pygame.draw.rect(
                screen, color,
                (x, y, CELL - 2, CELL - 2),
                border_radius=4
            )

            pygame.draw.rect(
                screen, GRID,
                (x, y, CELL - 2, CELL - 2), 1
            )

    # Room labels
    draw_text("CLASSROOM 1", OX + 15, OY + 15,
              NAVY, small)

    draw_text("CLASSROOM 2", OX + 285, OY + 15,
              NAVY, small)

    draw_text("COMPUTER LAB", OX + 465, OY + 15,
              NAVY, small)

    draw_text("LIBRARY", OX + 20, OY + 365,
              NAVY, small)

    draw_text("CORRIDOR", OX + 275, OY + 220,
              GREY, small)

    # Exit labels
    draw_text("EXIT A", OX - 5, OY + 175, GREEN, small)
    draw_text("EXIT B", OX + 650, OY + 175, GREEN, small)

    # Draw all evacuation paths
    for person in people:
        if person["path"] and not person["evacuated"]:

            for r, c in person["path"]:
                cx = OX + c * CELL + CELL // 2
                cy = OY + r * CELL + CELL // 2

                pygame.draw.circle(
                    screen, person["color"],
                    (cx, cy), 5
                )

    # Draw people
    for i, person in enumerate(people):

        if person["evacuated"]:
            continue

        r, c = person["pos"]
        cx = OX + c * CELL + CELL // 2
        cy = OY + r * CELL + CELL // 2

        pygame.draw.circle(
            screen, person["color"],
            (cx, cy), 13
        )

        pygame.draw.circle(
            screen, WHITE, (cx, cy), 13, 2
        )

        label = "W" if person["wheelchair"] else str(i + 1)
        draw_text(label, cx - 5, cy - 8, WHITE, small)


# ---------------- DASHBOARD ----------------
def draw_dashboard():

    panel = pygame.Rect(800, 145, 340, 480)

    pygame.draw.rect(
        screen, WHITE, panel,
        border_radius=15
    )

    draw_text("LIVE MONITOR", 825, 165, NAVY, medium)

    total = len(people)
    evacuated = sum(p["evacuated"] for p in people)
    remaining = total - evacuated

    draw_text("PEOPLE", 825, 220, GREY, small)
    draw_text(str(total), 825, 245, NAVY, large)

    draw_text("SAFE", 930, 220, GREY, small)
    draw_text(str(evacuated), 930, 245, GREEN, large)

    draw_text("REMAINING", 1040, 220, GREY, small)
    draw_text(str(remaining), 1040, 245, RED, large)

    # Progress bar
    pygame.draw.rect(
        screen, FLOOR, (825, 295, 285, 16),
        border_radius=7
    )

    if total:
        progress = int(285 * evacuated / total)

        pygame.draw.rect(
            screen, GREEN,
            (825, 295, progress, 16),
            border_radius=7
        )

    draw_text("EVACUATION PROGRESS", 825, 325,
              NAVY, small)

    draw_text("EXIT STATUS", 825, 375, NAVY, medium)

    draw_text(
        "Exit A: " + ("BLOCKED" if blocked_a else "OPEN"),
        825, 415, RED if blocked_a else GREEN
    )

    draw_text(
        "Exit B: " + ("BLOCKED" if blocked_b else "OPEN"),
        825, 450, RED if blocked_b else GREEN
    )

    draw_text("ACCESSIBILITY", 825, 495, NAVY, medium)

    draw_text("Wheelchair user: Active", 825, 530,
              GREEN, small)

    draw_text("Stairs avoided for this user", 825, 555,
              GREY, small)

    draw_text("ALGORITHM: BFS", 825, 590,
              BLUE, small)


# ---------------- MAIN DISPLAY ----------------
def draw_screen():

    screen.fill(BG)

    draw_text("SAFEPATH", 42, 30, NAVY, large)

    draw_text(
        "INTELLIGENT EMERGENCY EVACUATION SYSTEM",
        42, 75, GREY, font
    )

    # Emergency banner
    if active:
        banner_color = RED if (pygame.time.get_ticks() // 500) % 2 == 0 else ORANGE
        pygame.draw.rect(
            screen, banner_color,
            (42, 110, 1098, 28),
            border_radius=5
        )
        draw_text("! EMERGENCY DRILL IN PROGRESS !",
                  410, 114, WHITE, small)

    else:
        pygame.draw.rect(
            screen, GREEN,
            (42, 110, 1098, 28),
            border_radius=5
        )
        draw_text("SYSTEM READY",
                  510, 114, WHITE, small)

    draw_map()
    draw_dashboard()

    draw_text(message, 42, 645, NAVY, small)

    draw_button(
        start_btn,
        "START / PAUSE",
        GREEN if not active else ORANGE
    )

    draw_button(reset_btn, "RESET", BLUE)

    draw_button(
        exit_a_btn,
        "OPEN EXIT A" if blocked_a else "BLOCK EXIT A",
        BLUE if blocked_a else RED
    )

    draw_button(
        exit_b_btn,
        "OPEN EXIT B" if blocked_b else "BLOCK EXIT B",
        BLUE if blocked_b else RED
    )

    pygame.display.flip()


# ---------------- INITIALISE ----------------
for person in people:
    person["evacuated"] = False
    person["path"] = []
    person["index"] = 0

last_move = 0

# ---------------- MAIN LOOP ----------------
while running:

    clock.tick(60)

    for event in pygame.event.get():

        if event.type == pygame.QUIT:
            running = False

        if event.type == pygame.MOUSEBUTTONDOWN:

            if start_btn.collidepoint(event.pos):

                if active:
                    active = False
                    message = "Drill paused."
                else:
                    if all(p["evacuated"] for p in people):
                        start_drill()
                    elif any(p["path"] for p in people):
                        active = True
                        message = "Drill resumed."
                    else:
                        start_drill()

            elif reset_btn.collidepoint(event.pos):
                reset_drill()

            elif exit_a_btn.collidepoint(event.pos):
                blocked_a = not blocked_a

                if active:
                    replan_routes()
                else:
                    message = "Exit A status updated."

            elif exit_b_btn.collidepoint(event.pos):
                blocked_b = not blocked_b

                if active:
                    replan_routes()
                else:
                    message = "Exit B status updated."

    # Move all people during the drill
    if active:

        now = pygame.time.get_ticks()

        if now - last_move >= 450:

            last_move = now

            for person in people:

                if person["evacuated"]:
                    continue

                if not person["path"]:
                    continue

                if person["index"] < len(person["path"]) - 1:

                    person["index"] += 1
                    person["pos"] = person["path"][person["index"]]

                else:
                    person["evacuated"] = True

            if all(p["evacuated"] or not p["path"] for p in people):
                active = False

                if all(p["evacuated"] for p in people):
                    message = "SUCCESS! All occupants evacuated."
                else:
                    message = "Drill stopped. Some occupants need assistance."

    draw_screen()

pygame.quit()