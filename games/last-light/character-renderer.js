function drawCharacter2D(o, player) {
    ctx.save();

    // 1. 基础动画参数计算
    const phase = o.walkPhase || (state.elapsed * (o.type === 'runner' ? 14 : 8));
    const isMoving = o.moving || (player && (state.move || 0));
    const walkStep = isMoving ? Math.sin(phase) * 5 : 0;
    const yOff = o.yOffset || (isMoving ? Math.abs(Math.sin(phase * 2)) * -2 : 0);

    // 行走起伏偏移
    ctx.translate(0, yOff);

    // 受击形变 (Squash & Stretch)
    if (o.hitTimer && o.hitTimer > 0) {
        const squash = Math.sin(o.hitTimer * Math.PI) * 0.2;
        ctx.scale(1 + squash, 1 - squash);
    }

    // 斜投影阴影（绘制于最底层）
    const shadowRadius = o.type === 'brute' ? 18 : (o.type === 'crawler' ? 16 : 12);
    ellipse(-2, 3, shadowRadius, shadowRadius * 0.65, 'rgba(0, 0, 0, 0.35)');
    if (o.elite) {
        ctx.save();
        ctx.strokeStyle = 'rgba(192, 132, 252, 0.9)';
        ctx.lineWidth = 2;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.ellipse(0, 0, 25, 18, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
    }

    // ------------------------------------------------------------------------
    // 1) 玩家 (Player)
    // ------------------------------------------------------------------------
    if (player) {
        // 头灯扇形光束 (从头部向前 +x 照出)
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(8, 0);
        ctx.arc(8, 0, 160, -Math.PI / 5, Math.PI / 5);
        ctx.closePath();
        const lightGrad = ctx.createRadialGradient(8, 0, 8, 8, 0, 160);
        lightGrad.addColorStop(0, 'rgba(255, 245, 200, 0.35)');
        lightGrad.addColorStop(1, 'rgba(255, 245, 200, 0)');
        ctx.fillStyle = lightGrad;
        ctx.fill();
        ctx.restore();

        // 双脚：躯干下方两个小椭圆鞋，交替前后迈步
        ellipse(-4 + walkStep, -8, 4.5, 3, '#1e2420');
        ellipse(-4 - walkStep, 8, 4.5, 3, '#1e2420');

        // 躯干：深绿外套椭圆
        ellipse(-1, 0, 10, 11, '#2e4d36');
        ellipse(-7, 0, 4.5, 7, '#1b2e20'); // 背包细节

        // 左臂：从左肩向前伸出
        const gAnim = typeof gatherAnim !== 'undefined' ? gatherAnim : 0;
        const gSwing = gAnim > 0 ? Math.sin((0.3 - gAnim) * Math.PI * 2 * 10) * 4 : 0;
        line(-1, -9, 10 + gSwing, -6, '#2e4d36', 4.5);
        circle(10 + gSwing, -6, 2.5, '#e5c09f'); // 左手

        // 右臂与武器：受 recoil 反冲与 gatherAnim 影响
        const recoil = typeof gunRecoil !== 'undefined' ? gunRecoil : 0;
        const rx = -recoil * 6;
        const rwx = 10 + rx;
        const rwy = 6;
        line(-1, 9, rwx, rwy, '#2e4d36', 4.5);
        circle(rwx, rwy, 2.5, '#e5c09f'); // 右手

        // 武器绘制 (0=铁棍, 1=石斧, 2=手枪)
        const wType = state.weapon || 0;
        if (wType === 0) {
            line(rwx, rwy, rwx + 16, rwy, '#9aa5b0', 3.5);
            circle(rwx + 16, rwy, 2, '#67727e');
        } else if (wType === 1) {
            line(rwx, rwy, rwx + 14, rwy, '#5c4033', 3.5);
            poly([[rwx + 11, rwy - 5], [rwx + 16, rwy - 4], [rwx + 14, rwy + 5], [rwx + 9, rwy + 3]], '#6e6e6e');
        } else if (wType === 2) {
            line(rwx, rwy, rwx + 10, rwy, '#222222', 4);
            line(rwx + 4, rwy, rwx + 10, rwy, '#555555', 2);
        } else if (wType === 3) {
            line(rwx, rwy, rwx + 15, rwy, '#343b3d', 6);
            line(rwx + 4, rwy - 2, rwx + 16, rwy - 2, '#9aa7a6', 2);
            line(rwx + 3, rwy + 3, rwx + 8, rwy + 10, '#554331', 4);
        }

        // 头部：在躯干前上方 (+x 轴偏前)
        circle(5, 0, 8.5, '#e5c09f'); // 肤色
        // 深色头发弧
        ctx.beginPath();
        ctx.arc(4, 0, 8.7, Math.PI * 0.55, Math.PI * 1.45);
        ctx.strokeStyle = '#1a1a1a';
        ctx.lineWidth = 3.5;
        ctx.stroke();

        // 头灯光点
        circle(11, 0, 2.5, '#ffee55');
        circle(11, 0, 1.2, '#ffffff');
    }
    // ------------------------------------------------------------------------
    // 2-7) 感染者 (Zombies)
    // ------------------------------------------------------------------------
    else {
        const type = o.type || 'walker';

        if (type === 'suicide') {
            // 3) 自爆者：黄色肥硕躯干、呼吸缩放、胸口红光核心、短臂
            const pulse = 1 + Math.sin(state.elapsed * 10) * 0.08;
            ellipse(-3 + walkStep, -9, 4.5, 3, '#3a2e15');
            ellipse(-3 - walkStep, 9, 4.5, 3, '#3a2e15');

            ellipse(0, 0, 14 * pulse, 13 * pulse, '#c29b27');

            const blink = (Math.sin(state.elapsed * 18) + 1) * 0.5;
            circle(2, 0, 7 * pulse, `rgba(255, ${Math.floor(40 + blink * 120)}, 0, 0.85)`);
            circle(2, 0, 3.5 * pulse, '#ffffff');

            line(1, -11, 8, -9, '#a8851f', 4);
            line(1, 11, 8, 9, '#a8851f', 4);
            circle(8, 0, 6.5, '#998033');
            circle(11, -2, 1.2, '#ff0000');
            circle(11, 2, 1.2, '#ff0000');

        } else if (type === 'crawler') {
            // 4) 爬行者：扁平椭圆身体贴地、头部在前、尾巴摆动、四肢爬行
            const tailWiggle = Math.sin(state.elapsed * 12) * 5;
            line(-10, 0, -20, tailWiggle, '#3d4e40', 3.5);

            line(3, -6, 12 + walkStep, -11, '#2d3b30', 3);
            line(3, 6, 12 - walkStep, 11, '#2d3b30', 3);
            line(-6, -6, -2 - walkStep, -10, '#2d3b30', 3);
            line(-6, 6, -2 + walkStep, 10, '#2d3b30', 3);

            ellipse(0, 0, 13, 7, '#475c4b');
            circle(9, 0, 6, '#75947a');
            circle(12, -2, 1.2, '#ff1111');
            circle(12, 2, 1.2, '#ff1111');

        } else if (type === 'acid') {
            // 5) 喷酸者：紫绿菱形躯干、头部蓄力绿光、双臂下垂
            ellipse(-3 + walkStep, -7, 4, 3, '#24172b');
            ellipse(-3 - walkStep, 7, 4, 3, '#24172b');

            poly([[11, 0], [0, -10], [-11, 0], [0, 10]], '#4d2d5e');
            poly([[7, 0], [0, -6], [-7, 0], [0, 6]], '#2e593c');

            line(-2, -9, 3, -10, '#4d2d5e', 3.5);
            line(-2, 9, 3, 10, '#4d2d5e', 3.5);

            circle(7, 0, 7, '#673ab7');
            const glowR = 3 + Math.sin(state.elapsed * 9) * 1.5;
            circle(8, 0, glowR, '#00ff66');

        } else if (type === 'brute') {
            // 6) 巨型者：放大版 walker，棕色躯干，强壮巨臂
            ellipse(-4 + walkStep * 1.2, -13, 7, 4.5, '#261911');
            ellipse(-4 - walkStep * 1.2, 13, 7, 4.5, '#261911');

            ellipse(2, 0, 18, 15, '#543723');

            line(2, -14, 21, -9, '#543723', 6.5);
            line(2, 14, 21, 9, '#543723', 6.5);
            line(21, -9, 24, -10, '#8b0000', 2.5);
            line(21, 9, 24, 10, '#8b0000', 2.5);

            circle(12, 0, 10, '#785438');
            circle(17, -4, 2, '#ff0000');
            circle(17, 4, 2, '#ff0000');

        } else if (type === 'runner') {
            // 7) 疾跑者：瘦长版 walker，快速摆臂
            const rStep = Math.sin(state.elapsed * 16) * 7;
            ellipse(-2 + rStep, -6, 4, 2.5, '#1e2e21');
            ellipse(-2 - rStep, 6, 4, 2.5, '#1e2e21');

            ellipse(2, 0, 10, 6.5, '#2c4532');

            line(1, -6, 11 + rStep, -8, '#2c4532', 3);
            line(1, 6, 11 - rStep, 8, '#2c4532', 3);

            circle(9, 0, 6.5, '#769e79');
            circle(13, -2, 1.2, '#ff3300');
            circle(13, 2, 1.2, '#ff3300');

        } else {
            // 2) 普通感染者 walker：灰绿躯干前倾、头部低垂在前方、血爪抓挠
            ellipse(-2 + walkStep, -8, 4.5, 3, '#242e23');
            ellipse(-2 - walkStep, 8, 4.5, 3, '#242e23');

            ellipse(2, 0, 11.5, 9.5, '#3b4f3c');

            // 抓挠双臂与爪端血线
            line(2, -8, 15, -5, '#3b4f3c', 4);
            line(2, 8, 15, 5, '#3b4f3c', 4);
            line(15, -5, 18, -6, '#8b0000', 2);
            line(15, 5, 18, 6, '#8b0000', 2);

            // 灰白肤色头部与红眼睛
            circle(8, 0, 8, '#9cb099');
            circle(12, -3, 1.3, '#ff1111');
            circle(12, 3, 1.3, '#ff1111');
        }
    }

    ctx.restore();

    // ------------------------------------------------------------------------
    // UI 层绘制：血条与特种名称（取消旋转，保持水平向正）
    // ------------------------------------------------------------------------
    ctx.save();
    ctx.rotate(-o.angle);

    const barW = player ? 36 : 28;
    const barH = 4;
    const barY = player ? -26 : -22;

    if (player || (o.hp && o.hp < o.maxHp)) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
        ctx.fillRect(-barW / 2 - 1, barY - 1, barW + 2, barH + 2);

        const ratio = Math.max(0, Math.min(1, o.hp / (o.maxHp || 100)));
        ctx.fillStyle = player ? '#34d399' : (ratio > 0.5 ? '#f59e0b' : '#ef4444');
        ctx.fillRect(-barW / 2, barY, barW * ratio, barH);
    }

    if (!player && o.type && o.type !== 'walker') {
        const typeNames = {
            suicide: '自爆者',
            crawler: '爬行者',
            acid: '喷酸者',
            brute: '巨型者',
            runner: '疾跑者'
        };
        if (typeNames[o.type]) {
            ctx.fillStyle = '#ffffff';
            ctx.font = '10px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText((o.elite ? '精英 ' : '') + typeNames[o.type], 0, barY - 4);
        }
    }

    ctx.restore();
}

window.LastLightCharacter = { draw: drawCharacter2D };
