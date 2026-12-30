// Curvy metallic vehicles, flying helicopter, spawning and smooth camera tracking
const sky = document.createElement('canvas');
sky.width = 256;
sky.height = 128;
const sg = sky.getContext('2d');
[['#8fc7ff', 0, 50], ['#ffffff', 50, 14], ['#5d7f4a', 64, 64]].forEach(([c, y, h]) => {
    sg.fillStyle = c;
    sg.fillRect(0, y, 256, h);
});
const envMap = new THREE.CanvasTexture(sky);
envMap.mapping = THREE.EquirectangularReflectionMapping;

const paint = c => new THREE.MeshPhongMaterial({
    color: c,
    specular: '#ffffff',
    shininess: 110,
    envMap,
    combine: THREE.MixOperation,
    reflectivity: 0.35
});

const wheelMat = new THREE.MeshLambertMaterial({ color: 0x222222 });
const rimMat = new THREE.MeshPhongMaterial({ color: 0xcccccc, shininess: 80 });
const glassMat = new THREE.MeshPhongMaterial({ color: 0x223344, shininess: 100, opacity: 0.7, transparent: true });

function createWheel(radius, width) {
    const wheelGroup = new THREE.Group();
    const tire = new THREE.Mesh(
        new THREE.CylinderGeometry(radius, radius, width, 16),
        wheelMat
    );
    tire.rotation.z = Math.PI / 2;
    const rim = new THREE.Mesh(
        new THREE.CylinderGeometry(radius * 0.6, radius * 0.6, width + 0.02, 10),
        rimMat
    );
    rim.rotation.z = Math.PI / 2;
    wheelGroup.add(tire, rim);
    return wheelGroup;
}

function createScooter(color = 0x9b9b3a) {
    const group = new THREE.Group();
    group.userData = { type: 'scooter', name: 'സ്കൂട്ടർ' };
    group.wheels = [];

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.5, 1.4), paint(color));
    body.position.set(0, 0.5, 0);
    body.castShadow = true;
    group.add(body);

    const shield = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.8, 0.2), paint(color));
    shield.position.set(0, 0.9, 0.6);
    shield.rotation.x = -0.2;
    group.add(shield);

    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.15, 0.7), wheelMat);
    seat.position.set(0, 0.8, -0.25);
    group.add(seat);

    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.8, 8), wheelMat);
    handle.rotation.z = Math.PI / 2;
    handle.position.set(0, 1.3, 0.5);
    group.add(handle);

    const frontWheel = createWheel(0.28, 0.18);
    frontWheel.position.set(0, 0.28, 0.65);
    const backWheel = createWheel(0.28, 0.18);
    backWheel.position.set(0, 0.28, -0.65);

    group.add(frontWheel, backWheel);
    group.wheels.push(frontWheel, backWheel);

    return group;
}

function createAuto(color = 0x111111) {
    const group = new THREE.Group();
    group.userData = { type: 'auto', name: 'ഓട്ടോറിക്ഷ' };
    group.wheels = [];

    const base = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.5, 2.2), paint(color));
    base.position.set(0, 0.55, 0);
    group.add(base);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.15, 1.9), paint(0xf1c40f));
    roof.position.set(0, 1.7, -0.1);
    group.add(roof);

    const frontPost = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.9, 0.1), glassMat);
    frontPost.position.set(0, 1.2, 0.75);
    group.add(frontPost);

    const frontWheel = createWheel(0.28, 0.2);
    frontWheel.position.set(0, 0.28, 0.95);
    const backLeft = createWheel(0.28, 0.2);
    backLeft.position.set(-0.65, 0.28, -0.7);
    const backRight = createWheel(0.28, 0.2);
    backRight.position.set(0.65, 0.28, -0.7);

    group.add(frontWheel, backLeft, backRight);
    group.wheels.push(frontWheel, backLeft, backRight);

    return group;
}

function createCar(color = 0x2980b9) {
    const group = new THREE.Group();
    group.userData = { type: 'car', name: 'കാർ' };
    group.wheels = [];

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.6, 3.6), paint(color));
    chassis.position.set(0, 0.65, 0);
    group.add(chassis);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.65, 1.9), paint(color));
    cabin.position.set(0, 1.25, -0.2);
    group.add(cabin);

    const fl = createWheel(0.35, 0.25); fl.position.set(-0.85, 0.35, 1.15);
    const fr = createWheel(0.35, 0.25); fr.position.set(0.85, 0.35, 1.15);
    const bl = createWheel(0.35, 0.25); bl.position.set(-0.85, 0.35, -1.15);
    const br = createWheel(0.35, 0.25); br.position.set(0.85, 0.35, -1.15);

    group.add(fl, fr, bl, br);
    group.wheels.push(fl, fr, bl, br);

    return group;
}

// Array to hold all spawned vehicles
window.vehicles = window.vehicles || [];

function spawnVehicles(targetScene) {
    const s = targetScene || window.scene;
    if (!s) return;

    const specs = [
        { fn: () => createScooter(0x9b9b3a), x: 3, z: 5, ry: 0 },
        { fn: () => createScooter(0xc0392b), x: -4, z: -12, ry: Math.PI / 2 },
        { fn: () => createAuto(0x111111), x: -6, z: 8, ry: Math.PI },
        { fn: () => createCar(0x2980b9), x: 8, z: -18, ry: -Math.PI / 4 },
        { fn: () => createCar(0x27ae60), x: -12, z: -30, ry: 0 }
    ];

    specs.forEach(item => {
        const v = item.fn();
        v.position.set(item.x, 0, item.z);
        v.rotation.y = item.ry;
        v.currentSpeed = 0;
        v.currentAngle = item.ry;
        s.add(v);
        window.vehicles.push(v);
    });
}

// Auto-spawn if scene is already available
if (typeof scene !== 'undefined') {
    spawnVehicles(scene);
} else if (window.scene) {
    spawnVehicles(window.scene);
}

// Smooth steering, wheel rotation and behind-camera tracking
function updateVehicleMovement(vehicle, input, dt, camera) {
    const maxSpeed = 12;
    const accel = 15;
    const turnSpeed = 2.2;

    if (vehicle.currentSpeed === undefined) vehicle.currentSpeed = 0;
    if (vehicle.currentAngle === undefined) vehicle.currentAngle = vehicle.rotation.y;

    // Acceleration / Braking
    if (input.forward) {
        vehicle.currentSpeed = Math.min(maxSpeed, vehicle.currentSpeed + accel * dt);
    } else if (input.backward) {
        vehicle.currentSpeed = Math.max(-maxSpeed / 2, vehicle.currentSpeed - accel * dt);
    } else {
        vehicle.currentSpeed *= Math.pow(0.2, dt);
        if (Math.abs(vehicle.currentSpeed) < 0.05) vehicle.currentSpeed = 0;
    }

    // Smooth Turning
    if (Math.abs(vehicle.currentSpeed) > 0.1) {
        const dir = vehicle.currentSpeed > 0 ? 1 : -1;
        if (input.left) vehicle.currentAngle += turnSpeed * dt * dir;
        if (input.right) vehicle.currentAngle -= turnSpeed * dt * dir;
    }

    // Apply smooth angle interpolation (prevents instant snapping)
    let angleDiff = vehicle.currentAngle - vehicle.rotation.y;
    while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
    while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
    vehicle.rotation.y += angleDiff * Math.min(1, dt * 8);

    // Move vehicle forward
    const dx = Math.sin(vehicle.rotation.y) * vehicle.currentSpeed * dt;
    const dz = Math.cos(vehicle.rotation.y) * vehicle.currentSpeed * dt;
    vehicle.position.x += dx;
    vehicle.position.z += dz;

    // Wheel spinning animation
    if (vehicle.wheels && vehicle.wheels.length > 0) {
        const radius = vehicle.userData.type === 'car' ? 0.35 : 0.28;
        const spin = (vehicle.currentSpeed / radius) * dt;
        vehicle.wheels.forEach(w => {
            w.rotation.x += spin;
        });
    }

    // Keep camera smoothly behind the vehicle (never jumps to the front)
    if (camera) {
        const dist = 7;
        const height = 4;
        const targetX = vehicle.position.x - Math.sin(vehicle.rotation.y) * dist;
        const targetZ = vehicle.position.z - Math.cos(vehicle.rotation.y) * dist;
        const targetY = vehicle.position.y + height;

        const lerpFactor = Math.min(1, dt * 6);
        camera.position.x += (targetX - camera.position.x) * lerpFactor;
        camera.position.y += (targetY - camera.position.y) * lerpFactor;
        camera.position.z += (targetZ - camera.position.z) * lerpFactor;

        camera.lookAt(
            vehicle.position.x,
            vehicle.position.y + 1.2,
            vehicle.position.z
        );
    }
}

window.createScooter = createScooter;
window.createAuto = createAuto;
window.createCar = createCar;
window.spawnVehicles = spawnVehicles;
window.updateVehicleMovement = updateVehicleMovement;
