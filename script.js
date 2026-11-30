import * as THREE from 'three';
import { OrbitControls } from 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/controls/OrbitControls.js';

// =====================================
// SAFEPATH - THREE FLOOR COLLEGE MODEL
// =====================================

const container = document.getElementById("scene");

if (!container) {
    throw new Error('Cannot find the element with id="scene".');
}

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x101827);

const camera = new THREE.PerspectiveCamera(
    50,
    container.clientWidth / container.clientHeight,
    0.1,
    1000
);

camera.position.set(13, 13, 17);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(container.clientWidth, container.clientHeight);
renderer.shadowMap.enabled = true;
container.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
// Keyboard navigation
controls.enableDamping = true;
controls.dampingFactor = 0.05;

controls.enableRotate = true;
controls.enableZoom = true;
controls.enablePan = true;

controls.minDistance = 5;
controls.maxDistance = 100;

controls.maxPolarAngle = Math.PI;
controls.minPolarAngle = 0;

controls.update();

controls.enableRotate = true;
controls.enableZoom = true;
controls.enablePan = true;

controls.minPolarAngle = 0;
controls.maxPolarAngle = Math.PI;

controls.minAzimuthAngle = -Infinity;
controls.maxAzimuthAngle = Infinity;

controls.minDistance = 2;
controls.maxDistance = 100;

window.addEventListener("keydown", (event) => {
    const forward = new THREE.Vector3();
    camera.getWorldDirection(forward);
    forward.y = 0;
    forward.normalize();

    const right = new THREE.Vector3()
        .crossVectors(forward, camera.up)
        .normalize();

    const movement = new THREE.Vector3();

    if (event.key.toLowerCase() === "w") movement.add(forward);
    if (event.key.toLowerCase() === "s") movement.sub(forward);
    if (event.key.toLowerCase() === "a") movement.sub(right);
    if (event.key.toLowerCase() === "d") movement.add(right);

    if (movement.lengthSq() > 0) {
        movement.normalize().multiplyScalar(0.5);
        camera.position.add(movement);
        controls.target.add(movement);
        controls.update();
    }
});
controls.enableDamping = true;
controls.target.set(0, 0, 0);
controls.maxPolarAngle = Math.PI * 0.49;
controls.minDistance = 7;
controls.maxDistance = 35;

// =====================================
// LIGHTS
// =====================================

scene.add(new THREE.HemisphereLight(0xffffff, 0x536477, 2));

const sunlight = new THREE.DirectionalLight(0xffffff, 2);
sunlight.position.set(10, 20, 10);
sunlight.castShadow = true;
scene.add(sunlight);

// =====================================
// MATERIALS
// =====================================

const materials = {
    ground: new THREE.MeshStandardMaterial({ color: 0x405b49 }),
    floor: new THREE.MeshStandardMaterial({ color: 0xc8d3df }),
    corridor: new THREE.MeshStandardMaterial({ color: 0xe4e9ef }),
    wall: new THREE.MeshStandardMaterial({ color: 0xf0eee8 }),
    glass: new THREE.MeshStandardMaterial({
        color: 0x51b8d4,
        transparent: true,
        opacity: 0.55
    }),
    door: new THREE.MeshStandardMaterial({ color: 0x805b3c }),
    stairs: new THREE.MeshStandardMaterial({ color: 0x8897a8 }),
    route: new THREE.MeshStandardMaterial({
        color: 0xffc928,
        emissive: 0x8c5900
    })
};

const roomColors = {
    entrance: 0x68b7a1,
    reception: 0x80a9d8,
    office: 0xc6a3d8,
    classroom: 0x83b6d4,
    lab: 0x77c6bd,
    seminar: 0xe3b779,
    library: 0xb1a0d8
};

// =====================================
// 3D OBJECT HELPERS
// =====================================

function box(parent, name, x, y, z, w, h, d, material) {
    const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, d),
        material
    );

    mesh.position.set(x, y, z);
    mesh.name = name;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
}

function addLabel(parent, message, x, y, z) {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 128;

    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "rgba(16,24,39,0.88)";
    ctx.fillRect(0, 0, 512, 128);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 38px Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(message, 256, 64);

    const texture = new THREE.CanvasTexture(canvas);
    const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: texture, transparent: true })
    );

    sprite.position.set(x, y, z);
    sprite.scale.set(3.5, 0.88, 1);
    parent.add(sprite);
    return sprite;
}

// =====================================
// FLOOR DATA
// =====================================

const floorData = [
    {
        id: 0,
        name: "Ground Floor",
        rooms: [
            { id: "entrance", name: "Main Entrance", x: -5, z: 4 },
            { id: "reception", name: "Reception", x: 0, z: 4 },
            { id: "office", name: "Admin Office", x: 5, z: 4 }
        ]
    },
    {
        id: 1,
        name: "First Floor",
        rooms: [
            { id: "classroom", name: "Classroom", x: -5, z: 4 },
            { id: "lab", name: "Computer Lab", x: 0, z: 4 },
            { id: "seminar", name: "Seminar Room", x: 5, z: 4 }
        ]
    },
    {
        id: 2,
        name: "Second Floor",
        rooms: [
            { id: "library", name: "Library", x: -5, z: 4 },
            { id: "classroom2", name: "Classroom 2", x: 0, z: 4 },
            { id: "seminar2", name: "Study Room", x: 5, z: 4 }
        ]
    }
];

const FLOOR_HEIGHT = 4.5;
const floors = [];
const locations = {};

// =====================================
// BUILD A SINGLE FLOOR
// =====================================

function buildFloor(data) {
    const group = new THREE.Group();
    group.name = data.name;
    group.position.y = data.id * FLOOR_HEIGHT;

    // Open-top floor slab
    box(group, "Floor slab", 0, -0.18, 0, 18, 0.35, 14, materials.floor);

    // Main corridor
    box(group, "Main corridor", 0, 0.02, 0, 17, 0.06, 3, materials.corridor);
    addLabel(group, "MAIN CORRIDOR", 0, 0.65, 0);

    // Outside wall segments, leaving an entrance opening
    box(group, "Back wall", 0, 1.5, -6.8, 18, 3, 0.25, materials.wall);
    box(group, "Left wall", -8.8, 1.5, 0, 0.25, 3, 14, materials.wall);
    box(group, "Right wall", 8.8, 1.5, 0, 0.25, 3, 14, materials.wall);

    // Front wall with central entrance gap
    box(group, "Front left wall", -5.5, 1.5, 6.8, 7, 3, 0.25, materials.wall);
    box(group, "Front right wall", 5.5, 1.5, 6.8, 7, 3, 0.25, materials.wall);

    // Room dividers, with gaps for doors
    for (const x of [-2.5, 2.5]) {
        box(group, "Room divider upper", x, 1.5, 4.8, 0.2, 3, 4, materials.wall);
        box(group, "Room divider lower", x, 1.5, -4.8, 0.2, 3, 4, materials.wall);
    }

    // Room walls facing the corridor, with door openings
    for (const x of [-5, 0, 5]) {
        box(group, "Room back wall", x, 1.5, -6, 5, 3, 0.2, materials.wall);

        box(group, "Front room wall left", x - 1.8, 1.5, 1.7,
            1.4, 3, 0.2, materials.wall);

        box(group, "Front room wall right", x + 1.8, 1.5, 1.7,
            1.4, 3, 0.2, materials.wall);

        box(group, "Door", x, 1.05, 1.7,
            1.1, 2.1, 0.08, materials.door);
    }

    // Rooms and labels
    for (const room of data.rooms) {
        const color = new THREE.MeshStandardMaterial({
            color: roomColors[room.id] || 0x9cb9cc,
            transparent: true,
            opacity: 0.75
        });

        box(group, room.name, room.x, 0.04, room.z, 4.7, 0.08, 4.8, color);
        addLabel(group, room.name, room.x, 0.8, room.z);

        locations[room.id] = {
            floor: data.id,
            position: new THREE.Vector3(room.x, 0.2, 1.2)
        };

        // Room marker
        const marker = new THREE.Mesh(
            new THREE.SphereGeometry(0.2, 16, 16),
            new THREE.MeshStandardMaterial({
                color: 0x21d6aa,
                emissive: 0x064b39
            })
        );
        marker.position.set(room.x, 0.5, 1.2);
        group.add(marker);
    }

    // Staircase zone
    box(group, "Stair landing", 7, 0.06, 0, 2.5, 0.12, 3, materials.stairs);

    for (let i = 0; i < 7; i++) {
        box(
            group,
            "Stair step",
            7,
            0.15 + i * 0.16,
            1.1 - i * 0.32,
            2,
            0.25,
            0.38,
            materials.stairs
        );
    }

    addLabel(group, "STAIRS / LIFT", 7, 1.2, -1.5);

    // Lift area marker
    box(group, "Lift", 7, 1, -3.5, 2, 2, 2, materials.glass);
    addLabel(group, "LIFT", 7, 2.3, -3.5);

    scene.add(group);
    floors.push(group);
}

// Build all three floors
floorData.forEach(buildFloor);

// Stair connection positions
locations.stairs = {
    floor: 0,
    position: new THREE.Vector3(7, 0.2, 0)
};

// Add campus ground
box(scene, "Campus ground", 0, -0.75, 0, 30, 0.5, 25, materials.ground);

// =====================================
// FLOOR SELECTOR UI
// =====================================

const floorSelector = document.createElement("select");
floorSelector.id = "floorSelector";

floorSelector.style.cssText = `
    position:absolute;
    top:12px;
    left:12px;
    z-index:10;
    padding:10px;
    border-radius:8px;
    background:#17283d;
    color:white;
    border:1px solid #71849c;
    font-size:14px;
    max-width:48%;
`;

floorData.forEach(floor => {
    const option = document.createElement("option");
    option.value = floor.id;
    option.textContent = floor.name;
    floorSelector.appendChild(option);
});

container.style.position = "relative";
container.appendChild(floorSelector);

let activeFloor = 0;

function selectFloor(index) {
    activeFloor = Number(index);

    floors.forEach((floor, i) => {
        floor.visible = i === activeFloor;
    });

    const baseY = activeFloor * FLOOR_HEIGHT;

    controls.target.set(0, baseY, 0);
    camera.position.set(13, baseY + 13, 17);
    controls.update();

    if (status) {
        status.textContent = floorData[activeFloor].name + " selected.";
    }
}

floorSelector.addEventListener("change", () => {
    selectFloor(floorSelector.value);
});

// =====================================
// ROUTE NAVIGATION
// =====================================

let routeObjects = [];

function clearRoute() {
    routeObjects.forEach(object => {
        object.parent.remove(object);
        object.geometry.dispose();
    });
    routeObjects = [];
}

function drawRouteSegment(group, points) {
    if (points.length < 2) return;

    const curve = new THREE.CatmullRomCurve3(points);
    const geometry = new THREE.TubeGeometry(curve, 32, 0.12, 8, false);

    const line = new THREE.Mesh(geometry, materials.route);
    line.position.y = 0.35;
    group.add(line);
    routeObjects.push(line);
}

function showRoute(startId, destinationId) {
    clearRoute();

    const start = locations[startId];
    const destination = locations[destinationId];

    if (!start || !destination) {
        status.textContent = "Please select valid locations.";
        return;
    }

    const startFloor = start.floor;
    const endFloor = destination.floor;

    // Route on the starting floor
    const startGroup = floors[startFloor];
    drawRouteSegment(startGroup, [
        start.position.clone(),
        new THREE.Vector3(start.position.x, 0.2, 0),
        new THREE.Vector3(7, 0.2, 0)
    ]);

    // Route on the destination floor
    const endGroup = floors[endFloor];

    if (startFloor !== endFloor) {
        drawRouteSegment(endGroup, [
            new THREE.Vector3(7, 0.2, 0),
            new THREE.Vector3(destination.position.x, 0.2, 0),
            destination.position.clone()
        ]);
    } else {
        drawRouteSegment(startGroup, [
            new THREE.Vector3(7, 0.2, 0),
            new THREE.Vector3(destination.position.x, 0.2, 0),
            destination.position.clone()
        ]);
    }

    selectFloor(startFloor);

    if (startFloor === endFloor) {
        status.textContent =
            "Route displayed on " + floorData[startFloor].name + ".";
        instructions.textContent =
            "Follow the highlighted corridor route to " + destinationId + ".";
    } else {
        status.textContent = "Multi-floor route selected.";

        instructions.textContent =
            "Go to the stairs or lift on " +
            floorData[startFloor].name +
            ". Select " +
            floorData[endFloor].name +
            " to view the next part of your route.";
    }
}

// =====================================
// CONNECT EXISTING HTML CONTROLS
// =====================================

const startSelect = document.getElementById("start");
const destinationSelect = document.getElementById("destination");
const status = document.getElementById("status");
const instructions = document.getElementById("instructions");

const allRooms = [
    ...floorData.flatMap(floor => floor.rooms)
];

function populateLocationSelect(select) {
    if (!select) return;

    select.innerHTML = "";

    allRooms.forEach(room => {
        const option = document.createElement("option");
        option.value = room.id;
        option.textContent =
            room.name + " — " + floorData.find(f => f.rooms.includes(room)).name;
        select.appendChild(option);
    });
}

populateLocationSelect(startSelect);
populateLocationSelect(destinationSelect);

if (startSelect) startSelect.value = "entrance";
if (destinationSelect) destinationSelect.value = "library";

const navigateButton = document.getElementById("navigate");

if (navigateButton) {
    navigateButton.addEventListener("click", () => {
        showRoute(startSelect.value, destinationSelect.value);
    });
}
// =====================================
// GPS - OUTDOOR LOCATION ONLY
// =====================================

const locationButton = document.getElementById("location");

if (locationButton) {
    locationButton.addEventListener("click", () => {
        if (!navigator.geolocation) {
            status.textContent = "GPS is not supported.";
            return;
        }

        status.textContent = "Requesting outdoor GPS permission...";

        navigator.geolocation.getCurrentPosition(
            position => {
                status.textContent =
                    "Outdoor GPS received: " +
                    position.coords.latitude.toFixed(5) + ", " +
                    position.coords.longitude.toFixed(5);
            },
            () => {
                status.textContent =
                    "Location unavailable. Check browser permission.";
            },
            { enableHighAccuracy: true, timeout: 15000 }
        );
    });
}

// =====================================
// RESPONSIVE MOBILE DISPLAY
// =====================================

function resizeScene() {
    const width = container.clientWidth;
    const height = container.clientHeight;

    if (!width || !height) return;

    camera.aspect = width / height;
    camera.updateProjectionMatrix();

    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
}

window.addEventListener("resize", resizeScene);

if ("ResizeObserver" in window) {
    new ResizeObserver(resizeScene).observe(container);
}

// =====================================
// INITIAL FLOOR AND ANIMATION
// =====================================-

selectFloor(0);

function animate() {
    requestAnimationFrame(animate);
    controls.update();
    renderer.render(scene, camera);
}

animate();

if (status) {
    status.textContent = "SafePath 3-floor 3D simulation loaded.";
}
/* =====================================
   SAFEPATH - VOICE NAVIGATION
===================================== */

function speak(message) {
    if (!("speechSynthesis" in window)) {
        status.textContent = "Speech is not supported.";
        return;
    }

    window.speechSynthesis.cancel();

    const speech = new SpeechSynthesisUtterance(message);
    speech.lang = "en-IN";
    speech.rate = 0.9;
    speech.pitch = 1;

    window.speechSynthesis.speak(speech);
}

const voiceButton = document.getElementById("voice");

const SpeechRecognition =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;

let recognition = null;
let listening = false;
let lastInstruction = "";

if (SpeechRecognition) {
    recognition = new SpeechRecognition();
    recognition.lang = "en-IN";
    recognition.continuous = false;
    recognition.interimResults = false;

    recognition.onstart = () => {
        listening = true;
        status.textContent = "Listening for your destination...";
    };

    recognition.onend = () => {
        listening = false;
    };

    recognition.onerror = (event) => {
        listening = false;
        status.textContent = "Voice error: " + event.error;
    };

    recognition.onresult = (event) => {
        const command = event.results[0][0].transcript
            .toLowerCase()
            .trim();

        status.textContent = "You said: " + command;

        handleVoiceCommand(command);
    };
}

function findRoom(command) {
    const rooms = [...allRooms];

    rooms.sort((a, b) => b.name.length - a.name.length);

    return rooms.find(room =>
        command.includes(room.name.toLowerCase()) ||
        command.includes(room.id.toLowerCase())
    );
}

function handleVoiceCommand(command) {

    // STOP
    if (
        command.includes("stop") ||
        command.includes("cancel")
    ) {
        if (recognition) recognition.stop();

        window.speechSynthesis.cancel();

        instructions.textContent = "Navigation stopped.";
        speak("Navigation stopped.");
        return;
    }

    // REPEAT
    if (
        command.includes("repeat") ||
        command.includes("again")
    ) {
        speak(lastInstruction || "No navigation instruction yet.");
        return;
    }

    // HELP
    if (command.includes("help")) {
        speak(
            "You can say navigate to library, " +
            "navigate to computer lab, " +
            "where am I, repeat instructions, " +
            "or stop navigation."
        );
        return;
    }

    // CURRENT SELECTED LOCATION
    if (
        command.includes("where am i") ||
        command.includes("my location")
    ) {
        const room = allRooms.find(
            item => item.id === startSelect.value
        );

        speak(
            "Your selected starting location is " +
            (room ? room.name : "unknown") +
            ". This is the selected location, not live indoor tracking."
        );
        return;
    }

    // REACHED STAIRS - CHANGE TO DESTINATION FLOOR
    if (
        command.includes("reached stairs") ||
        command.includes("reached the lift") ||
        command.includes("reached elevator")
    ) {
        const destination = locations[destinationSelect.value];

        if (destination) {
            selectFloor(destination.floor);

            lastInstruction =
                "You are viewing " +
                floorData[destination.floor].name +
                ". Continue towards " +
                destinationSelect.options[
                    destinationSelect.selectedIndex
                ].text;

            speak(lastInstruction);
        }

        return;
    }

    // SET STARTING ROOM BY VOICE
    if (
        command.includes("i am at") ||
        command.includes("start from")
    ) {
        const room = findRoom(command);

        if (room) {
            startSelect.value = room.id;

            speak("Starting location set to " + room.name);
        } else {
            speak("I could not identify that starting room.");
        }

        return;
    }

    // FIND DESTINATION BY VOICE
    const room = findRoom(command);

    if (room) {
        destinationSelect.value = room.id;

        showRoute(startSelect.value, room.id);

        const start = locations[startSelect.value];
        const destination = locations[room.id];

        if (start.floor === destination.floor) {
            lastInstruction =
                "Route to " + room.name +
                " is displayed on the " +
                floorData[destination.floor].name +
                ". Follow the highlighted route through the main corridor.";
        } else {
            lastInstruction =
                "Your destination is " + room.name +
                ". First reach the stairs or lift on your current floor. " +
                "Then say reached stairs to continue to the destination floor.";
        }

        instructions.textContent = lastInstruction;
        speak(lastInstruction);

        return;
    }

    speak(
        "Sorry, I did not understand. " +
        "Please say a room name such as library or computer lab."
    );
}

// VOICE BUTTON
if (voiceButton) {
    voiceButton.addEventListener("click", () => {

        if (!recognition) {
            speak(
                "Voice recognition is unavailable. " +
                "Please use a supported browser such as Chrome."
            );
            return;
        }

        if (listening) {
            recognition.stop();
            return;
        }

        speak("SafePath voice assistance activated.");

        try {
            recognition.start();
        } catch (error) {
            status.textContent =
                "Please wait and try voice assistance again.";
        }
    });
}
