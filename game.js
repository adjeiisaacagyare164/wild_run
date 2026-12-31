"use strict";

/* =========================================================
   WILD RUN — 3D FOREST RANGER ADVENTURE
   Engine: Babylon.js
   Controls: Keyboard + Touch
========================================================= */

(() => {
    const $ = (id) => document.getElementById(id);

    const canvas = $("gameCanvas");
    const loadingScreen = $("loadingScreen");

    if (!canvas) return;

    const ui = {
        intro: $("introPanel"),
        pause: $("pausePanel"),
        end: $("endPanel"),
        start: $("startButton"),
        restart: $("restartButton"),
        pauseButton: $("pauseButton"),
        resume: $("resumeButton"),
        quit: $("quitButton"),

        distance: $("distanceValue"),
        coins: $("coinValue"),
        score: $("scoreValue"),
        xp: $("xpFill"),
        xpLabel: $("xpLabel"),
        level: $("levelLabel"),
        health: $("healthValue"),
        healthFill: $("healthFill"),

        mission: $("missionPanel"),
        missionTitle: $("missionTitle"),
        missionDescription: $("missionDescription"),
        missionProgress: $("missionProgress"),

        radio: $("radioPanel"),
        radioMessage: $("radioMessage"),

        event: $("eventNotification"),
        eventTitle: $("eventTitle"),
        eventMessage: $("eventMessage"),

        toast: $("toast"),

        finalScore: $("finalScore"),
        finalCoins: $("finalCoins"),
        finalDistance: $("finalDistance"),
        endTitle: $("endTitle"),
        endMessage: $("endMessage"),
        engineError: $("engineError"),

        left: $("leftButton"),
        right: $("rightButton"),
        jump: $("jumpButton"),
        slide: $("slideButton")
    };

    let engine;
    let scene;
    let camera;
    let player;
    let playerParts = {};

    let gameState = "ready";
    let lastTime = 0;
    let elapsed = 0;
    let spawnTimer = 0;
    let sceneryTimer = 0;
    let radioTimer = 0;
    let radioMessageTimer = 0;
    let toastTimer = 0;
    let eventTimer = 0;

    const lanes = [-2.3, 0, 2.3];

    const game = {
        lane: 1,
        targetX: 0,
        jumpVelocity: 0,
        sliding: false,
        slideTimer: 0,
        invulnerable: 0,

        speed: 13,
        distance: 0,
        coins: 0,
        score: 0,
        xp: 0,
        level: 1,
        health: 100,

        missionTarget: 10,
        missionCollected: 0,

        obstacles: [],
        pickups: [],
        trees: [],
        decorations: []
    };

    const materials = {};

    /* =====================================================
       MATERIALS
    ===================================================== */

    function makeMaterial(name, color, options = {}) {
        const material = new BABYLON.StandardMaterial(name, scene);

        material.diffuseColor = BABYLON.Color3.FromHexString(color);
        material.specularColor = new BABYLON.Color3(0.12, 0.12, 0.12);

        if (options.emissive) {
            material.emissiveColor =
                BABYLON.Color3.FromHexString(options.emissive);
        }

        return material;
    }

    function createMaterials() {
        materials.grass = makeMaterial("forestGround", "#315d35");
        materials.path = makeMaterial("forestTrail", "#98774e");
        materials.pathEdge = makeMaterial("pathEdge", "#c3a06a");

        materials.trunk = makeMaterial("treeTrunk", "#65442c");
        materials.leaves = makeMaterial("treeLeaves", "#1d6039");
        materials.leavesLight = makeMaterial("treeLeavesLight", "#38844a");

        materials.rock = makeMaterial("rock", "#777b75");
        materials.log = makeMaterial("log", "#79502f");
        materials.branch = makeMaterial("branch", "#9a7043");

        materials.gold = makeMaterial("coin", "#ffc928", {
            emissive: "#8d6410"
        });

        materials.rangerClothes = makeMaterial("rangerClothes", "#315b3e");
        materials.rangerPants = makeMaterial("rangerPants", "#35483b");
        materials.skin = makeMaterial("rangerSkin", "#bd8965");
        materials.hat = makeMaterial("rangerHat", "#8a673a");
        materials.backpack = makeMaterial("backpack", "#9a7540");
        materials.black = makeMaterial("boots", "#282c27");
        materials.white = makeMaterial("eyes", "#eeeecc");

        materials.red = makeMaterial("warning", "#b64a35");
        materials.bush = makeMaterial("bush", "#397a43");
    }

    /* =====================================================
       SCENE AND CAMERA
    ===================================================== */

    function createScene() {
        scene = new BABYLON.Scene(engine);

        scene.clearColor = new BABYLON.Color4(0.57, 0.75, 0.69, 1);
        scene.fogMode = BABYLON.Scene.FOGMODE_EXP2;
        scene.fogDensity = 0.006;
        scene.fogColor = new BABYLON.Color3(0.57, 0.75, 0.69);

        camera = new BABYLON.FollowCamera(
            "rangerCamera",
            new BABYLON.Vector3(0, 5, -11),
            scene
        );

        camera.radius = 12;
        camera.heightOffset = 4.5;
        camera.rotationOffset = 0;
        camera.cameraAcceleration = 0.06;
        camera.maxCameraSpeed = 30;
        camera.lockedTarget = null;

        camera.inputs.clear();
        scene.activeCamera = camera;

        const ambient = new BABYLON.HemisphericLight(
            "forestAmbient",
            new BABYLON.Vector3(0, 1, 0),
            scene
        );

        ambient.intensity = 0.85;

        const sunlight = new BABYLON.DirectionalLight(
            "forestSun",
            new BABYLON.Vector3(-0.4, -1, 0.5),
            scene
        );

        sunlight.intensity = 0.75;

        createMaterials();
        createEnvironment();
        createPlayer();

        camera.lockedTarget = player;

        return scene;
    }

    /* =====================================================
       ENVIRONMENT
    ===================================================== */

    function createEnvironment() {
        const ground = BABYLON.MeshBuilder.CreateGround(
            "forestGround",
            { width: 200, height: 200 },
            scene
        );

        ground.position.z = 50;
        ground.material = materials.grass;

        const path = BABYLON.MeshBuilder.CreateBox(
            "forestPath",
            { width: 8, height: 0.12, depth: 200 },
            scene
        );

        path.position.set(0, 0.02, 50);
        path.material = materials.path;

        for (let side of [-1, 1]) {
            const edge = BABYLON.MeshBuilder.CreateBox(
                "pathBorder",
                { width: 0.22, height: 0.18, depth: 200 },
                scene
            );

            edge.position.set(side * 4, 0.08, 50);
            edge.material = materials.pathEdge;
        }

        for (let i = 0; i < 32; i++) {
            createTree(-1, 10 + i * 5);
            createTree(1, 12 + i * 5);
        }

        for (let i = 0; i < 24; i++) {
            createBush(
                (Math.random() > 0.5 ? 1 : -1) *
                (5 + Math.random() * 5),
                Math.random() * 120
            );
        }
    }

    function createTree(side, z) {
        const root = new BABYLON.TransformNode("forestTree", scene);

        const x = side * (6 + Math.random() * 8);

        root.position.set(x, 0, z);

        const height = 3 + Math.random() * 3;

        const trunk = BABYLON.MeshBuilder.CreateCylinder(
            "treeTrunk",
            {
                height,
                diameterTop: 0.25,
                diameterBottom: 0.55
            },
            scene
        );

        trunk.position.y = height / 2;
        trunk.parent = root;
        trunk.material = materials.trunk;

        const leaves = BABYLON.MeshBuilder.CreateSphere(
            "treeCrown",
            {
                diameter: 3 + Math.random() * 1.5,
                segments: 5
            },
            scene
        );

        leaves.position.y = height + 1;
        leaves.parent = root;
        leaves.material =
            Math.random() > 0.5
                ? materials.leaves
                : materials.leavesLight;

        game.trees.push(root);

        return root;
    }

    function createBush(x, z) {
        const bush = BABYLON.MeshBuilder.CreateSphere(
            "forestBush",
            {
                diameter: 1.2 + Math.random(),
                segments: 5
            },
            scene
        );

        bush.position.set(x, 0.5, z);
        bush.material = materials.bush;

        game.decorations.push(bush);
    }

    /* =====================================================
       PLAYER CHARACTER
    ===================================================== */

    function createPlayer() {
        player = new BABYLON.TransformNode("rangerPlayer", scene);

        player.position.set(0, 0, 0);

        const torso = BABYLON.MeshBuilder.CreateBox(
            "rangerTorso",
            { width: 0.85, height: 1.15, depth: 0.48 },
            scene
        );

        torso.position.y = 1.55;
        torso.parent = player;
        torso.material = materials.rangerClothes;

        const head = BABYLON.MeshBuilder.CreateSphere(
            "rangerHead",
            { diameter: 0.65, segments: 12 },
            scene
        );

        head.position.y = 2.48;
        head.parent = player;
        head.material = materials.skin;

        const hat = BABYLON.MeshBuilder.CreateCylinder(
            "rangerHat",
            {
                height: 0.16,
                diameterTop: 0.55,
                diameterBottom: 0.9
            },
            scene
        );

        hat.position.y = 2.85;
        hat.parent = player;
        hat.material = materials.hat;

        const backpack = BABYLON.MeshBuilder.CreateBox(
            "rangerBackpack",
            { width: 0.55, height: 0.75, depth: 0.3 },
            scene
        );

        backpack.position.set(0, 1.65, -0.35);
        backpack.parent = player;
        backpack.material = materials.backpack;

        const leftLeg = BABYLON.MeshBuilder.CreateBox(
            "leftLeg",
            { width: 0.27, height: 0.8, depth: 0.3 },
            scene
        );

        leftLeg.position.set(-0.23, 0.48, 0);
        leftLeg.parent = player;
        leftLeg.material = materials.rangerPants;

        const rightLeg = BABYLON.MeshBuilder.CreateBox(
            "rightLeg",
            { width: 0.27, height: 0.8, depth: 0.3 },
            scene
        );

        rightLeg.position.set(0.23, 0.48, 0);
        rightLeg.parent = player;
        rightLeg.material = materials.rangerPants;

        const leftBoot = BABYLON.MeshBuilder.CreateBox(
            "leftBoot",
            { width: 0.32, height: 0.2, depth: 0.48 },
            scene
        );

        leftBoot.position.set(-0.23, 0.12, 0.08);
        leftBoot.parent = player;
        leftBoot.material = materials.black;

        const rightBoot = BABYLON.MeshBuilder.CreateBox(
            "rightBoot",
            { width: 0.32, height: 0.2, depth: 0.48 },
            scene
        );

        rightBoot.position.set(0.23, 0.12, 0.08);
        rightBoot.parent = player;
        rightBoot.material = materials.black;

        const leftArm = BABYLON.MeshBuilder.CreateBox(
            "leftArm",
            { width: 0.25, height: 0.85, depth: 0.25 },
            scene
        );

        leftArm.position.set(-0.58, 1.55, 0);
        leftArm.parent = player;
        leftArm.material = materials.rangerClothes;

        const rightArm = BABYLON.MeshBuilder.CreateBox(
            "rightArm",
            { width: 0.25, height: 0.85, depth: 0.25 },
            scene
        );

        rightArm.position.set(0.58, 1.55, 0);
        rightArm.parent = player;
        rightArm.material = materials.rangerClothes;

        playerParts = {
            torso,
            head,
            hat,
            backpack,
            leftLeg,
            rightLeg,
            leftArm,
            rightArm
        };
    }

    function animatePlayer() {
        if (!player) return;

        const running = gameState === "running";

        if (running && !game.sliding && game.jumpVelocity === 0) {
            const swing = Math.sin(elapsed * 11) * 0.45;

            playerParts.leftLeg.rotation.x = swing;
            playerParts.rightLeg.rotation.x = -swing;

            playerParts.leftArm.rotation.x = -swing;
            playerParts.rightArm.rotation.x = swing;
        } else {
            playerParts.leftLeg.rotation.x = 0;
            playerParts.rightLeg.rotation.x = 0;
            playerParts.leftArm.rotation.x = 0;
            playerParts.rightArm.rotation.x = 0;
        }

        if (game.sliding) {
            playerParts.torso.scaling.y = 0.65;
            playerParts.head.position.y = 1.8;
            playerParts.hat.position.y = 2.15;
            playerParts.backpack.position.y = 1.25;
        } else {
            playerParts.torso.scaling.y = 1;
            playerParts.head.position.y = 2.48;
            playerParts.hat.position.y = 2.85;
            playerParts.backpack.position.y = 1.65;
        }
    }

    /* =====================================================
       OBSTACLES
    ===================================================== */

    function randomLane(excludedLanes = []) {
        const availableLanes = lanes
            .map((_, index) => index)
            .filter((index) => !excludedLanes.includes(index));

        return availableLanes[
            Math.floor(Math.random() * availableLanes.length)
        ];
    }

    function createObstacle(lane = randomLane()) {
        const type = Math.random();

        let mesh;

        if (type < 0.4) {
            mesh = BABYLON.MeshBuilder.CreateSphere(
                "rockObstacle",
                { diameter: 1.5, segments: 5 },
                scene
            );

            mesh.position.y = 0.65;
            mesh.material = materials.rock;
            mesh.metadata = { type: "rock" };

        } else if (type < 0.75) {
            mesh = BABYLON.MeshBuilder.CreateBox(
                "fallenLog",
                { width: 2, height: 0.75, depth: 0.8 },
                scene
            );

            mesh.position.y = 0.4;
            mesh.material = materials.log;
            mesh.metadata = { type: "log" };

        } else {
            mesh = BABYLON.MeshBuilder.CreateBox(
                "lowBranch",
                { width: 2, height: 0.35, depth: 0.6 },
                scene
            );

            mesh.position.y = 1.8;
            mesh.material = materials.branch;
            mesh.metadata = { type: "branch" };
        }

        mesh.position.x = lanes[lane];
        mesh.position.z = 55;

        game.obstacles.push(mesh);
    }

    /* =====================================================
       COINS AND WILDLIFE RESCUE
    ===================================================== */

    function createCoin(lane, z = 55) {
        const coin = BABYLON.MeshBuilder.CreateCylinder(
            "goldCoin",
            {
                height: 0.12,
                diameter: 0.7,
                tessellation: 20
            },
            scene
        );

        coin.rotation.x = Math.PI / 2;
        coin.position.set(lanes[lane], 1.2, z);
        coin.material = materials.gold;

        coin.metadata = { type: "coin" };

        game.pickups.push(coin);
    }

    function createRescue(lane, z = 55) {
        const animal = BABYLON.MeshBuilder.CreateSphere(
            "wildlifeRescue",
            { diameter: 1.1, segments: 8 },
            scene
        );

        animal.position.set(lanes[lane], 0.6, z);
        animal.material = materials.skin;

        animal.metadata = { type: "rescue" };

        game.pickups.push(animal);
    }

    /* =====================================================
       GAME UI
    ===================================================== */

    function updateUI() {
        ui.distance.textContent = Math.floor(game.distance);
        ui.coins.textContent = game.coins;
        ui.score.textContent = game.score;

        ui.level.textContent = `LEVEL ${game.level}`;
        ui.xpLabel.textContent = `${game.xp} XP`;

        ui.xp.style.width = `${Math.min(game.xp, 100)}%`;

        ui.health.textContent = `${Math.max(0, game.health)}%`;
        ui.healthFill.style.width = `${Math.max(0, game.health)}%`;

        ui.missionProgress.textContent =
            `${game.missionCollected} / ${game.missionTarget}`;
    }

    function showToast(message) {
        ui.toast.textContent = message;
        ui.toast.classList.add("show");

        clearTimeout(toastTimer);

        toastTimer = setTimeout(() => {
            ui.toast.classList.remove("show");
        }, 1800);
    }

    function showEvent(title, message) {
        ui.eventTitle.textContent = title;
        ui.eventMessage.textContent = message;
        ui.event.hidden = false;

        clearTimeout(eventTimer);

        eventTimer = setTimeout(() => {
            ui.event.hidden = true;
        }, 3500);
    }

    function showRadio(message) {
        ui.radioMessage.textContent = message;
        ui.radio.hidden = false;

        clearTimeout(radioMessageTimer);

        radioMessageTimer = setTimeout(() => {
            ui.radio.hidden = true;
        }, 4500);
    }

    function addXP(amount) {
        game.xp += amount;

        while (game.xp >= 100) {
            game.xp -= 100;
            game.level++;

            game.speed += 0.7;

            showToast(`LEVEL UP! LEVEL ${game.level}`);
            showEvent(
                "RANGER LEVEL UP",
                "Your experience in the forest is growing."
            );
        }

        updateUI();
    }

    function collectCoin() {
        game.coins++;
        game.score += 10;
        game.missionCollected++;

        addXP(5);

        if (game.missionCollected >= game.missionTarget) {
            game.missionCollected = 0;
            game.missionTarget += 5;

            game.score += 100;
            addXP(25);

            showToast("MISSION COMPLETED!");
            showRadio("Excellent work, Ranger. Keep exploring.");
        }

        updateUI();
    }

    /* =====================================================
       PLAYER MOVEMENT
    ===================================================== */

    function moveLeft() {
        if (gameState !== "running") return;

        game.lane = Math.max(0, game.lane - 1);
        game.targetX = lanes[game.lane];
    }

    function moveRight() {
        if (gameState !== "running") return;

        game.lane = Math.min(2, game.lane + 1);
        game.targetX = lanes[game.lane];
    }

    function jump() {
        if (gameState !== "running") return;
        if (game.jumpVelocity !== 0 || game.sliding) return;

        game.jumpVelocity = 9.5;
    }

    function slide() {
        if (gameState !== "running") return;
        if (game.sliding || game.jumpVelocity !== 0) return;

        game.sliding = true;
        game.slideTimer = 0.85;
    }

    function updatePlayer(dt) {
        player.position.x +=
            (game.targetX - player.position.x) *
            (1 - Math.exp(-12 * dt));

        if (game.jumpVelocity !== 0 || player.position.y > 0) {
            game.jumpVelocity -= 23 * dt;

            player.position.y += game.jumpVelocity * dt;

            if (player.position.y <= 0) {
                player.position.y = 0;
                game.jumpVelocity = 0;
            }
        }

        if (game.sliding) {
            game.slideTimer -= dt;

            if (game.slideTimer <= 0) {
                game.sliding = false;
            }
        }

        if (game.invulnerable > 0) {
            game.invulnerable -= dt;
        }

        animatePlayer();
    }

    /* =====================================================
       COLLISIONS
    ===================================================== */

    function damagePlayer() {
        if (game.invulnerable > 0) return;

        game.health -= 35;
        game.invulnerable = 1.2;

        showToast("WATCH OUT! YOU WERE HIT.");
        showEvent(
            "FOREST HAZARD",
            "Be careful, Ranger. Watch the trail ahead."
        );

        updateUI();

        if (game.health <= 0) {
            game.health = 0;
            updateUI();
            endGame();
        }
    }

    function checkCollisions() {
        if (gameState !== "running") return;

        for (let i = game.obstacles.length - 1; i >= 0; i--) {
            const obstacle = game.obstacles[i];

            const closeZ = Math.abs(obstacle.position.z) < 1.1;
            const closeX = Math.abs(
                obstacle.position.x - player.position.x
            ) < 1.05;

            if (closeZ && closeX) {
                const type = obstacle.metadata.type;

                const avoided =
                    (type === "branch" && game.sliding) ||
                    (type !== "branch" && player.position.y > 0.8);

                if (!avoided) {
                    damagePlayer();
                }

                obstacle.dispose();
                game.obstacles.splice(i, 1);

                if (gameState !== "running") return;
            }
        }

        for (let i = game.pickups.length - 1; i >= 0; i--) {
            const pickup = game.pickups[i];

            const closeZ = Math.abs(pickup.position.z) < 1.3;
            const closeX = Math.abs(
                pickup.position.x - player.position.x
            ) < 1.1;

            if (closeZ && closeX) {
                const type = pickup.metadata.type;

                if (type === "coin") {
                    collectCoin();
                    showToast("+10 POINTS");
                } else if (type === "rescue") {
                    game.score += 100;
                    addXP(30);

                    showToast("WILDLIFE RESCUED!");
                    showRadio(
                        "Ranger, thank you for protecting our wildlife."
                    );

                    showEvent(
                        "RESCUE SUCCESSFUL",
                        "A forest animal has been safely rescued."
                    );
                }

                pickup.dispose();
                game.pickups.splice(i, 1);
            }
        }
    }

    /* =====================================================
       WORLD MOVEMENT
    ===================================================== */

    function moveWorld(dt) {
        const movement = game.speed * dt;

        game.obstacles.forEach((item) => {
            item.position.z -= movement;
        });

        game.pickups.forEach((item) => {
            item.position.z -= movement;

            if (item.metadata.type === "coin") {
                item.rotation.y += dt * 3;
            }
        });

        game.trees.forEach((tree) => {
            tree.position.z -= movement;

            if (tree.position.z < -15) {
                tree.position.z += 165;
            }
        });

        game.decorations.forEach((item) => {
            item.position.z -= movement;

            if (item.position.z < -15) {
                item.position.z += 150;
            }
        });

        game.obstacles = game.obstacles.filter((item) => {
            if (item.position.z < -8) {
                item.dispose();
                return false;
            }

            return true;
        });

        game.pickups = game.pickups.filter((item) => {
            if (item.position.z < -8) {
                item.dispose();
                return false;
            }

            return true;
        });
    }

    function spawnObjects(dt) {
        spawnTimer -= dt;

        if (spawnTimer <= 0) {
            const obstacleLane = randomLane();
            createObstacle(obstacleLane);

            const pickupRoll = Math.random();
            const pickupLane = randomLane([obstacleLane]);

            if (pickupRoll > 0.94) {
                createRescue(pickupLane);
            } else if (pickupRoll > 0.25) {
                createCoin(pickupLane);
            }

            spawnTimer = Math.max(
                1.05,
                1.5 - (game.speed - 13) * 0.035
            );
        }
    }

    function updateGame(dt) {
        if (gameState !== "running") return;

        elapsed += dt;

        const previousWholeDistance = Math.floor(game.distance);
        game.distance += game.speed * dt;
        game.score += Math.floor(game.distance) - previousWholeDistance;

        game.speed = Math.min(25, game.speed + dt * 0.025);

        updatePlayer(dt);
        moveWorld(dt);
        spawnObjects(dt);
        checkCollisions();

        radioTimer += dt;

        if (radioTimer > 35) {
            radioTimer = 0;

            showRadio(
                "Forest Control here. Stay alert and keep the trail safe."
            );
        }

        sceneryTimer += dt;

        if (sceneryTimer > 12) {
            sceneryTimer = 0;

            if (Math.random() > 0.5) {
                showEvent(
                    "FOREST ACTIVITY",
                    "You hear movement among the trees."
                );
            }
        }

        updateUI();
    }

    /* =====================================================
       GAME STATE
    ===================================================== */

    function clearObjects() {
        game.obstacles.forEach((item) => item.dispose());
        game.pickups.forEach((item) => item.dispose());

        game.obstacles = [];
        game.pickups = [];
    }

    function resetGame() {
        clearObjects();
        clearTimeout(toastTimer);
        clearTimeout(eventTimer);
        clearTimeout(radioMessageTimer);

        game.lane = 1;
        game.targetX = 0;

        game.jumpVelocity = 0;
        game.sliding = false;
        game.slideTimer = 0;
        game.invulnerable = 0;

        game.speed = 13;
        game.distance = 0;
        game.coins = 0;
        game.score = 0;
        game.xp = 0;
        game.level = 1;
        game.health = 100;

        game.missionTarget = 10;
        game.missionCollected = 0;

        elapsed = 0;
        spawnTimer = 0;
        sceneryTimer = 0;
        radioTimer = 0;

        player.position.set(0, 0, 0);

        ui.toast.classList.remove("show");
        ui.event.hidden = true;
        ui.radio.hidden = true;
        ui.end.hidden = true;
        ui.pause.hidden = true;
        ui.intro.hidden = true;

        ui.mission.hidden = false;
        ui.radio.hidden = true;
        ui.event.hidden = true;

        ui.missionTitle.textContent = "Collect forest coins";
        ui.missionDescription.textContent =
            "Collect 10 coins during your adventure.";

        ui.pauseButton.hidden = false;
        $("playerHUD").hidden = false;

        document.querySelector(".touch-controls").hidden = false;

        updateUI();
    }

    function startGame() {
        resetGame();

        gameState = "running";
        lastTime = performance.now();

        showToast("YOUR ADVENTURE BEGINS!");
    }

    function pauseGame() {
        if (gameState !== "running") return;

        gameState = "paused";

        ui.pause.hidden = false;
        ui.pauseButton.hidden = true;
    }

    function resumeGame() {
        if (gameState !== "paused") return;

        gameState = "running";

        ui.pause.hidden = true;
        ui.pauseButton.hidden = false;

        lastTime = performance.now();
    }

    function endGame() {
        if (gameState === "over") return;

        gameState = "over";

        ui.pause.hidden = true;
        ui.end.hidden = false;

        ui.pauseButton.hidden = true;
        ui.mission.hidden = true;

        $("playerHUD").hidden = true;

        ui.finalScore.textContent = game.score;
        ui.finalCoins.textContent = game.coins;
        ui.finalDistance.textContent =
            Math.floor(game.distance);

        ui.endTitle.textContent =
            game.health <= 0 ? "RUN OVER" : "ADVENTURE ENDED";

        ui.endMessage.textContent =
            "Your journey through the forest has ended. Try again and beat your record.";
    }

    /* =====================================================
       INPUT
    ===================================================== */

    function setupControls() {
        window.addEventListener("keydown", (event) => {
            const key = event.key.toLowerCase();

            if (
                ["arrowleft", "arrowright", "arrowup", "arrowdown", " "]
                    .includes(key)
            ) {
                event.preventDefault();
            }

            if (key === "arrowleft" || key === "a") moveLeft();
            if (key === "arrowright" || key === "d") moveRight();

            if (
                key === "arrowup" ||
                key === "w" ||
                key === " "
            ) {
                jump();
            }

            if (
                key === "arrowdown" ||
                key === "s" ||
                key === "shift"
            ) {
                slide();
            }

            if (key === "escape" || key === "p") {
                if (gameState === "running") {
                    pauseGame();
                } else if (gameState === "paused") {
                    resumeGame();
                }
            }
        });

        ui.left.addEventListener("click", moveLeft);
        ui.right.addEventListener("click", moveRight);
        ui.jump.addEventListener("click", jump);
        ui.slide.addEventListener("click", slide);

        ui.start.addEventListener("click", startGame);
        ui.restart.addEventListener("click", startGame);

        ui.pauseButton.addEventListener("click", pauseGame);
        ui.resume.addEventListener("click", resumeGame);
        ui.quit.addEventListener("click", endGame);

        let touchStartX = 0;
        let touchStartY = 0;

        canvas.addEventListener("touchstart", (event) => {
            if (gameState !== "running") return;

            const touch = event.changedTouches[0];

            touchStartX = touch.clientX;
            touchStartY = touch.clientY;
        }, { passive: true });

        canvas.addEventListener("touchend", (event) => {
            if (gameState !== "running") return;

            const touch = event.changedTouches[0];

            const deltaX = touch.clientX - touchStartX;
            const deltaY = touch.clientY - touchStartY;

            if (Math.abs(deltaX) > Math.abs(deltaY)) {
                if (deltaX > 35) moveRight();
                if (deltaX < -35) moveLeft();
            } else {
                if (deltaY < -35) jump();
                if (deltaY > 35) slide();
            }
        }, { passive: true });
    }

    /* =====================================================
       RENDER LOOP
    ===================================================== */

    function renderLoop() {
        const now = performance.now();

        let dt = (now - lastTime) / 1000;

        lastTime = now;

        dt = Math.min(dt, 0.05);

        updateGame(dt);

        if (scene) {
            scene.render();
        }
    }

    /* =====================================================
       INITIALIZATION
    ===================================================== */

    function initialize() {
        if (typeof BABYLON === "undefined") {
            loadingScreen.hidden = true;
            ui.engineError.textContent =
                "The 3D game engine could not load. Check your connection, then refresh to start your adventure.";
            ui.engineError.hidden = false;
            ui.start.disabled = true;
            return;
        }

        try {
            engine = new BABYLON.Engine(
                canvas,
                true,
                {
                    preserveDrawingBuffer: false,
                    stencil: true,
                    adaptToDeviceRatio: true
                }
            );

            createScene();
            setupControls();

            loadingScreen.hidden = true;

            $("playerHUD").hidden = true;
            $("pauseButton").hidden = true;

            document.querySelector(".touch-controls").hidden = true;

            engine.runRenderLoop(renderLoop);

            window.addEventListener("resize", () => {
                engine.resize();
            });

        } catch (error) {
            console.error("Wild Run initialization error:", error);

            loadingScreen.hidden = true;
            ui.engineError.textContent =
                "The game could not start. Check your connection or browser's WebGL support, then refresh.";
            ui.engineError.hidden = false;
            ui.start.disabled = true;
        }
    }

    initialize();

})();
