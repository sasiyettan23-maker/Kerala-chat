// Curvy metallic vehicles, flying helicopter and smooth camera tracking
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
    group.wheels = [];

    // Body
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.5, 1.4), paint(color));
    body.position.set(0, 0.5, 0);
    group.add(body);

    // Front shield
    const shield = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.8, 0.2), paint(color));
    shield.position.set(0, 0.9, 0.6);
    shield.rotation.x = -0.2;
    group.add(shield);

    // Handlebar
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.8, 8), wheelMat);
    handle.rotation.z = Math.PI / 2;
    handle.position.set(0, 1.3, 0.5);
    group.add(handle);

    // Wheels
    const frontWheel = createWheel(0.28, 0.18);
    frontWheel.position.set(0, 0.28, 0.65);
    const backWheel = createWheel(0.28, 0.18);
    backWheel.position.set(0, 0.28, -0.65);

    group.add(frontWheel, backWheel);
    group.wheels.push(frontWheel, backWheel);

    return group;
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
        const spin = (vehicle.currentSpeed / 0.28) * dt;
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
