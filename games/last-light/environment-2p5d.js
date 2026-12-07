(function(global){
'use strict';
/**
 * 《余烬·最后防线》2.5D 高清环境与物品渲染引擎
 * 伪 3D 深度渲染规范：每个对象包含[底部投影] + [侧面立面] + [顶面/主结构] + [高光/细节]
 */

// ==========================================
// 1. 基础几何与阴影辅助函数
// ==========================================

function envEllipse(ctx, x, y, rx, ry, color) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
}

function envCircle(ctx, x, y, r, color) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
}

function envLine(ctx, x1, y1, x2, y2, color, width = 1) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
}

function envPoly(ctx, points, color, strokeColor = null, strokeWidth = 1) {
    if (points.length < 2) return;
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) {
        ctx.lineTo(points[i][0], points[i][1]);
    }
    ctx.closePath();
    if (color) {
        ctx.fillStyle = color;
        ctx.fill();
    }
    if (strokeColor) {
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = strokeWidth;
        ctx.stroke();
    }
}

function drawShadow(ctx, x, y, rx, ry, opacity = 0.35) {
    envEllipse(ctx, x + rx * 0.15, y + ry * 0.1, rx, ry, `rgba(12, 14, 18, ${opacity})`);
}

// ==========================================
// 2. 核心环境与物品绘制函数集
// ==========================================

/**
 * 1) 枯木 (枯竭变树桩)
 */
function drawTree(ctx, x, y, stock) {
    ctx.save();
    if (stock <= 0) {
        // 树桩形态
        drawShadow(ctx, x, y, 12, 6, 0.3);
        // 树桩侧面
        envPoly(ctx, [[x - 8, y], [x + 8, y], [x + 7, y - 10], [x - 7, y - 10]], "#3a2b1f");
        // 树桩截面顶面
        envEllipse(ctx, x, y - 10, 7, 4, "#6b523b");
        envEllipse(ctx, x, y - 10, 5, 2.8, "#543f2d");
        // 年轮细线
        envEllipse(ctx, x, y - 10, 3, 1.5, "#7a5f45");
    } else {
        // 完整枯树形态
        drawShadow(ctx, x, y, 26, 12, 0.45);

        // 树干侧面（深棕梯形与分支）
        envPoly(ctx, [[x - 7, y], [x + 7, y], [x + 4, y - 38], [x - 4, y - 38]], "#2d2016");
        envPoly(ctx, [[x - 4, y - 38], [x + 4, y - 38], [x + 2, y - 55], [x - 2, y - 55]], "#3b2b1e");

        // 主树干亮面边线
        envLine(ctx, x - 6, y, x - 3, y - 38, "#523c2a", 2);

        // 枯干分支
        envLine(ctx, x - 2, y - 30, x - 18, y - 48, "#2d2016", 4);
        envLine(ctx, x - 18, y - 48, x - 24, y - 56, "#2d2016", 2);
        envLine(ctx, x + 2, y - 35, x + 20, y - 50, "#2d2016", 4);

        // 顶面树冠 (灰绿不规则圆簇+高光)
        const topY = y - 62;
        const leaves = [
            { dx: -12, dy: topY + 6, r: 16, c: "#2e3b2f" },
            { dx: 14, dy: topY + 4, r: 17, c: "#2a362b" },
            { dx: -6, dy: topY - 10, r: 18, c: "#374738" },
            { dx: 8, dy: topY - 12, r: 19, c: "#425443" },
            { dx: 0, dy: topY - 4, r: 22, c: "#4c614d" }
        ];

        leaves.forEach(l => envCircle(ctx, x + l.dx, l.dy, l.r, l.c));
        // 顶部高光小簇
        envCircle(ctx, x - 4, topY - 12, 10, "#5b755d");
        envCircle(ctx, x + 5, topY - 16, 8, "#6a876d");
    }
    ctx.restore();
}

/**
 * 2) 石堆 (多面体石块，枯竭变碎石)
 */
function drawRock(ctx, x, y, stock) {
    ctx.save();
    if (stock <= 0) {
        // 碎石遗迹
        drawShadow(ctx, x, y, 16, 7, 0.25);
        envPoly(ctx, [[x - 10, y - 2], [x - 4, y - 6], [x - 2, y - 1], [x - 8, y + 2]], "#4b525d");
        envPoly(ctx, [[x + 2, y - 1], [x + 9, y - 4], [x + 12, y + 1], [x + 5, y + 3]], "#5b6370");
        envPoly(ctx, [[x - 3, y + 1], [x + 1, y - 3], [x + 4, y + 2]], "#3a404a");
    } else {
        // 多面立体巨石
        drawShadow(ctx, x, y, 28, 12, 0.4);

        const top = [x, y - 32];
        const left = [x - 22, y - 10];
        const right = [x + 22, y - 12];
        const bottom = [x + 2, y + 2];
        const mid = [x - 3, y - 14];

        // 暗面（右下/背光）
        envPoly(ctx, [mid, right, bottom], "#323842");
        envPoly(ctx, [top, right, mid], "#414854");

        // 亮面（左上/受光）
        envPoly(ctx, [top, mid, left], "#6b7482");
        envPoly(ctx, [left, mid, bottom], "#525a66");

        // 顶面凸起多边形高光
        envPoly(ctx, [[x - 8, y - 24], [x + 2, y - 28], [x + 8, y - 20], [x - 2, y - 16]], "#808a99");

        // 石块裂纹
        envLine(ctx, mid[0], mid[1], mid[0] - 8, mid[1] + 8, "#252930", 1.5);
        envLine(ctx, mid[0] - 8, mid[1] + 8, mid[0] - 14, mid[1] + 6, "#252930", 1);
    }
    ctx.restore();
}

/**
 * 3) 浆果丛
 */
function drawBush(ctx, x, y, stock) {
    ctx.save();
    drawShadow(ctx, x, y, 22, 10, 0.35);

    // 伪 3D 灌木底层与侧面（暗绿）
    envCircle(ctx, x - 10, y - 8, 14, "#1a2e19");
    envCircle(ctx, x + 10, y - 8, 14, "#172b16");
    envCircle(ctx, x, y - 14, 16, "#223b20");

    // 中层与顶面叶簇（明亮军绿）
    envCircle(ctx, x - 8, y - 16, 13, "#2e4f2b");
    envCircle(ctx, x + 8, y - 16, 13, "#345731");
    envCircle(ctx, x, y - 22, 15, "#416b3d");
    envCircle(ctx, x - 3, y - 26, 9, "#52854d"); // 顶高光

    // 浆果绘制
    if (stock > 0) {
        const berryCount = Math.min(stock, 8);
        const pos = [
            [-10, -18], [6, -24], [-2, -12], [10, -14], 
            [-12, -10], [2, -28], [12, -22], [-6, -24]
        ];

        for (let i = 0; i < berryCount; i++) {
            const bx = x + pos[i][0];
            const by = y + pos[i][1];
            // 红色浆果本体
            envCircle(ctx, bx, by, 3.5, "#d92323");
            // 高光点
            envCircle(ctx, bx - 1, by - 1, 1, "#ffffff");
        }
    }
    ctx.restore();
}

/**
 * 4) 物资箱 (木箱顶面+侧面+金属包边)
 */
function drawCrate(ctx, x, y) {
    ctx.save();
    drawShadow(ctx, x, y, 20, 10, 0.4);

    const w = 28, h = 18, z = 14;

    // 正立面 (暗木色)
    envPoly(ctx, [
        [x - w/2, y], [x + w/2, y], 
        [x + w/2, y - h], [x - w/2, y - h]
    ], "#4a3728");

    // 顶面 (亮木色)
    envPoly(ctx, [
        [x - w/2, y - h], [x + w/2, y - h], 
        [x + w/2 - 6, y - h - z], [x - w/2 - 6, y - h - z]
    ], "#735741");

    // 左侧面 (中度木色)
    envPoly(ctx, [
        [x - w/2, y], [x - w/2, y - h], 
        [x - w/2 - 6, y - h - z], [x - w/2 - 6, y - z]
    ], "#5c4432");

    // 木板缝隙纹理
    envLine(ctx, x - w/2, y - h/2, x + w/2, y - h/2, "#33251b", 1);
    envLine(ctx, x - w/2 - 3, y - h - z/2, x + w/2 - 3, y - h - z/2, "#523e2e", 1);

    // 金属加固包边与加固加号/交叉条
    envLine(ctx, x - w/2, y, x + w/2, y - h, "#2b2a29", 1.5);
    envLine(ctx, x - w/2, y - h, x + w/2, y, "#2b2a29", 1.5);

    // 金属包角 (左下、右下、左上、右上)
    const corners = [
        [x - w/2, y - 4, 4, 4], [x + w/2 - 4, y - 4, 4, 4],
        [x - w/2, y - h, 4, 4], [x + w/2 - 4, y - h, 4, 4]
    ];
    corners.forEach(c => {
        ctx.fillStyle = "#8c939e";
        ctx.fillRect(c[0], c[1], c[2], c[3]);
    });

    ctx.restore();
}

/**
 * 5) 营火 (三层伪 3D 动画 + 2/3 级石砌底座)
 */
function drawCampfire(ctx, x, y, level, t) {
    ctx.save();
    drawShadow(ctx, x, y, 22 + level * 4, 10 + level * 2, 0.5);

    // 2/3 级石砌底座 (伪 3D 圆柱台)
    if (level >= 2) {
        const r = 20 + (level - 2) * 6;
        // 底座侧面
        envPoly(ctx, [
            [x - r, y], [x + r, y], 
            [x + r, y - 8], [x - r, y - 8]
        ], "#363a40");
        // 底座顶面
        envEllipse(ctx, x, y - 8, r, r * 0.5, "#525861");
        envEllipse(ctx, x, y - 8, r - 3, (r - 3) * 0.5, "#282b30");
    }

    const fireCenterY = y - (level >= 2 ? 10 : 4);

    // 石头圈周围
    for (let i = 0; i < 8; i++) {
        const angle = (i / 8) * Math.PI * 2;
        const sx = x + Math.cos(angle) * 14;
        const sy = fireCenterY + Math.sin(angle) * 7;
        envCircle(ctx, sx, sy, 3.5, "#474d54");
        envCircle(ctx, sx - 1, sy - 1, 1.5, "#6b727d");
    }

    // 交叉木柴
    envLine(ctx, x - 10, fireCenterY + 4, x + 10, fireCenterY - 4, "#3d271d", 4);
    envLine(ctx, x - 10, fireCenterY - 4, x + 10, fireCenterY + 4, "#2b1b14", 4);

    // 动态跳动火焰 (三层: 外焰/内焰/火星)
    const flicker1 = Math.sin(t * 12) * 3;
    const flicker2 = Math.cos(t * 18) * 2;

    // 外焰 (橙红)
    ctx.beginPath();
    ctx.moveTo(x - 10, fireCenterY);
    ctx.quadraticCurveTo(x - 12 + flicker1, fireCenterY - 20, x, fireCenterY - 32 + flicker2);
    ctx.quadraticCurveTo(x + 12 + flicker2, fireCenterY - 20, x + 10, fireCenterY);
    ctx.fillStyle = "rgba(240, 78, 22, 0.85)";
    ctx.fill();

    // 内焰 (金黄)
    ctx.beginPath();
    ctx.moveTo(x - 6, fireCenterY);
    ctx.quadraticCurveTo(x - 6 + flicker2, fireCenterY - 12, x, fireCenterY - 22 - flicker1);
    ctx.quadraticCurveTo(x + 6 + flicker1, fireCenterY - 12, x + 6, fireCenterY);
    ctx.fillStyle = "rgba(255, 200, 35, 0.95)";
    ctx.fill();

    // 焰芯 (亮白黄)
    envEllipse(ctx, x, fireCenterY - 4, 3, 6, "#ffffff");

    // 火星粒子
    for (let i = 0; i < 4; i++) {
        const pT = (t * 2 + i * 0.75) % 1.5;
        const px = x + Math.sin(pT * 5 + i) * 12;
        const py = fireCenterY - 10 - pT * 22;
        const pSize = Math.max(0.1, (1.5 - pT) * 1.5);
        envCircle(ctx, px, py, pSize, "#ffea78");
    }

    ctx.restore();
}

/**
 * 6) 帐篷 (三角顶面+侧面+门洞)
 */
function drawTent(ctx, x, y) {
    ctx.save();
    drawShadow(ctx, x, y, 32, 14, 0.4);

    const ridgeTop = [x - 8, y - 36];
    const ridgeBack = [x - 28, y - 26];
    const frontLeft = [x - 18, y];
    const frontRight = [x + 18, y];
    const backLeft = [x - 38, y - 10];

    // 帐篷侧侧面/背光面 (深帆布绿)
    envPoly(ctx, [ridgeTop, ridgeBack, backLeft, frontLeft], "#2a3828");

    // 帐篷正面 (主受光面)
    envPoly(ctx, [ridgeTop, frontLeft, frontRight], "#3e523c");

    // 顶脊高光线
    envLine(ctx, ridgeTop[0], ridgeTop[1], ridgeBack[0], ridgeBack[1], "#597556", 2);

    // 门洞 (伪 3D 暗部凹陷)
    envPoly(ctx, [[x, y - 22], [x - 10, y], [x + 10, y]], "#121711");

    // 门帘卷边/固定绳
    envLine(ctx, x - 10, y, x - 12, y - 18, "#5e4c3e", 1.5);
    envLine(ctx, x + 10, y, x + 12, y - 18, "#5e4c3e", 1.5);
    envLine(ctx, frontRight[0], frontRight[1], frontRight[0] + 8, frontRight[1] + 4, "#a89f91", 1);

    ctx.restore();
}

/**
 * 7) 废墟建筑 (带旋转、墙体立体厚度、破损缺口与瓦砾)
 */
function drawRuin(ctx, x, y, w, h, rot) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);

    const wallH = 22; // 墙体高度

    // 阴影
    drawShadow(ctx, 0, 0, w / 2 + 4, h / 2 + 4, 0.35);

    // 墙基/主体外框 (2.5D 厚度)
    // 侧立面 (暗灰混凝土)
    envPoly(ctx, [
        [-w/2, h/2], [w/2, h/2], 
        [w/2, h/2 - wallH], [-w/2, h/2 - wallH]
    ], "#34383d");

    // 顶面 (亮灰砖墙顶)
    envPoly(ctx, [
        [-w/2, h/2 - wallH], [w/2, h/2 - wallH], 
        [w/2, -h/2 - wallH], [-w/2, -h/2 - wallH]
    ], "#596069");

    // 破损缺口 (锯齿状剪裁)
    envPoly(ctx, [
        [-w/4, h/2 - wallH - 1], [0, h/2 - wallH + 8], 
        [w/3, h/2 - wallH - 1], [w/6, h/2 - wallH + 4]
    ], "#25282c");

    // 裸露红砖细节
    ctx.fillStyle = "#8c4336";
    ctx.fillRect(-w/3, h/2 - wallH + 2, 6, 3);
    ctx.fillRect(w/4, h/2 - wallH + 3, 8, 3);

    // 散落瓦砾堆 (墙根处)
    envPoly(ctx, [[-w/2 - 4, h/2 + 2], [-w/2 + 6, h/2 - 4], [-w/2 + 2, h/2 + 4]], "#41464d");
    envPoly(ctx, [[w/4, h/2 + 1], [w/4 + 8, h/2 - 3], [w/4 + 12, h/2 + 3]], "#2d3136");

    ctx.restore();
}

/**
 * 8) 地面细节 (渲染视野内的草簇、碎石、裂纹、血迹)
 */
function drawGroundDetail(ctx, camera, vw, vh) {
    ctx.save();
    
    // 计算网格渲染区域
    const gridSize = 120;
    const startX = Math.floor((camera.x - vw / 2) / gridSize) * gridSize;
    const endX = Math.ceil((camera.x + vw / 2) / gridSize) * gridSize;
    const startY = Math.floor((camera.y - vh / 2) / gridSize) * gridSize;
    const endY = Math.ceil((camera.y + vh / 2) / gridSize) * gridSize;

    for (let gx = startX; gx < endX; gx += gridSize) {
        for (let gy = startY; gy < endY; gy += gridSize) {
            // 伪随机哈希，保证位置固定
            const hash = Math.abs(Math.sin(gx * 12.9898 + gy * 78.233) * 43758.5453) % 1;
            const px = gx + (hash * 0.7 + 0.1) * gridSize;
            const py = gy + ((hash * 13.1) % 0.7 + 0.1) * gridSize;

            if (hash < 0.25) {
                // 草丛小簇
                envLine(ctx, px, py, px - 3, py - 8, "#3b5232", 1.5);
                envLine(ctx, px, py, px, py - 11, "#49663d", 1.5);
                envLine(ctx, px, py, px + 4, py - 7, "#2e4227", 1.5);
            } else if (hash < 0.5) {
                // 碎石点
                envEllipse(ctx, px, py, 3, 1.8, "#26292e");
                envEllipse(ctx, px - 0.5, py - 0.5, 2, 1, "#5e6570");
            } else if (hash < 0.75) {
                // 裂纹
                ctx.beginPath();
                ctx.moveTo(px, py);
                ctx.lineTo(px + 8, py + 5);
                ctx.lineTo(px + 14, py + 3);
                ctx.lineTo(px + 18, py + 9);
                ctx.strokeStyle = "rgba(20, 22, 26, 0.6)";
                ctx.lineWidth = 1.2;
                ctx.stroke();
            } else {
                // 干燥血迹
                envEllipse(ctx, px, py, 7, 4, "rgba(64, 10, 10, 0.55)");
                envCircle(ctx, px + 4, py + 2, 2, "rgba(50, 8, 8, 0.5)");
            }
        }
    }
    ctx.restore();
}

/**
 * 9) 地面掉落物 (稀有度竖直光柱/呼吸光圈 + 高清 2.5D 图标)
 */
function drawItemDrop(ctx, x, y, type, rarity, t) {
    ctx.save();

    // 稀有度颜色表: 0:白, 1:蓝, 2:紫, 3:金
    const colors = [
        { main: "#e0e0e0", beam: "rgba(240, 240, 240, ", glow: "rgba(255, 255, 255, 0.4)" },
        { main: "#3b82f6", beam: "rgba(59, 130, 246, ", glow: "rgba(96, 165, 250, 0.5)" },
        { main: "#a855f7", beam: "rgba(168, 85, 247, ", glow: "rgba(192, 132, 252, 0.6)" },
        { main: "#f59e0b", beam: "rgba(245, 158, 11, ", glow: "rgba(251, 191, 36, 0.7)" }
    ];
    const rData = colors[rarity] || colors[0];

    // 地面呼吸光圈
    const pulse = Math.sin(t * 3) * 3;
    envEllipse(ctx, x, y, 14 + pulse, 7 + pulse * 0.5, rData.glow);

    // 竖直光柱
    const beamGrad = ctx.createLinearGradient(x, y, x, y - 45);
    beamGrad.addColorStop(0, rData.beam + "0.6)");
    beamGrad.addColorStop(0.7, rData.beam + "0.15)");
    beamGrad.addColorStop(1, rData.beam + "0.0)");
    
    ctx.beginPath();
    ctx.moveTo(x - 8 - pulse * 0.3, y);
    ctx.lineTo(x - 3, y - 45);
    ctx.lineTo(x + 3, y - 45);
    ctx.lineTo(x + 8 + pulse * 0.3, y);
    ctx.fillStyle = beamGrad;
    ctx.fill();

    // 悬浮浮动 Y 计算
    const floatY = y - 12 - Math.sin(t * 3.5) * 4;

    // 物品图标背景基座
    drawShadow(ctx, x, y, 10, 5, 0.3);
    envCircle(ctx, x, floatY, 11, "#1e222b");
    envCircle(ctx, x, floatY, 10, "#2d3340");
    ctx.strokeStyle = rData.main;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // 图标类型绘制
    if (type === 'ammo') {
        // 弹药：两发伪 3D 黄铜子弹
        envPoly(ctx, [[x - 4, floatY + 4], [x - 2, floatY + 4], [x - 2, floatY - 2], [x - 4, floatY - 2]], "#d99b26");
        envPoly(ctx, [[x - 4, floatY - 2], [x - 2, floatY - 2], [x - 3, floatY - 5]], "#f2c14e");
        envPoly(ctx, [[x + 1, floatY + 4], [x + 3, floatY + 4], [x + 3, floatY - 2], [x + 1, floatY - 2]], "#d99b26");
        envPoly(ctx, [[x + 1, floatY - 2], [x + 3, floatY - 2], [x + 2, floatY - 5]], "#f2c14e");
    } else if (type === 'food') {
        // 食物：罐头
        envPoly(ctx, [[x - 4, floatY + 4], [x + 4, floatY + 4], [x + 4, floatY - 2], [x - 4, floatY - 2]], "#a83232");
        envEllipse(ctx, x, floatY - 2, 4, 1.8, "#d1d5db"); // 罐头顶盖
    } else if (type === 'med') {
        // 药品：急救包带红十字
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(x - 5, floatY - 4, 10, 8);
        ctx.fillStyle = "#dc2626";
        ctx.fillRect(x - 1, floatY - 3, 2, 6);
        ctx.fillRect(x - 3, floatY - 1, 6, 2);
    } else if (type === 'parts') {
        // 部件：齿轮
        envCircle(ctx, x, floatY, 4.5, "#9ca3af");
        envCircle(ctx, x, floatY, 2, "#2d3340");
        for (let i = 0; i < 4; i++) {
            const a = (i / 4) * Math.PI * 2;
            envLine(ctx, x + Math.cos(a)*3, floatY + Math.sin(a)*3, x + Math.cos(a)*6, floatY + Math.sin(a)*6, "#9ca3af", 1.5);
        }
    }

    ctx.restore();
}

/**
 * 10) 路障 (木板立体构造 + 耐久裂纹 + 尖刺版)
 */
function drawBarricade(ctx, x, y, hp, maxHp, spiked) {
    ctx.save();
    drawShadow(ctx, x, y, 22, 9, 0.4);

    const damageRatio = 1 - Math.max(0, hp / maxHp);

    // X 型支撑架 (伪 3D 交叉木柱)
    envLine(ctx, x - 16, y + 2, x + 12, y - 22, "#3d2b1f", 5);
    envLine(ctx, x - 16, y - 22, x + 12, y + 2, "#2e2017", 5);

    // 横向主木板 (顶面 + 侧面)
    const boards = [-16, -6];
    boards.forEach((bY, idx) => {
        const topY = y + bY;
        // 侧面暗部
        envPoly(ctx, [
            [x - 20, topY + 6], [x + 20, topY + 6], 
            [x + 20, topY], [x - 20, topY]
        ], "#402e20");
        // 顶面亮部
        envPoly(ctx, [
            [x - 20, topY], [x + 20, topY], 
            [x + 18, topY - 3], [x - 22, topY - 3]
        ], "#6e523b");

        // 铁钉固定
        envCircle(ctx, x - 14, topY + 3, 1, "#9da3a8");
        envCircle(ctx, x + 14, topY + 3, 1, "#9da3a8");
    });

    // 破损裂纹绘制
    if (damageRatio > 0.2) {
        ctx.strokeStyle = "#1a120c";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(x - 5, y - 16);
        ctx.lineTo(x + 2, y - 12);
        if (damageRatio > 0.5) {
            ctx.lineTo(x - 2, y - 8);
            ctx.moveTo(x + 8, y - 6);
            ctx.lineTo(x + 15, y - 2);
        }
        ctx.stroke();
    }

    // 尖刺进化版 (刺穿型金属/木尖刺)
    if (spiked) {
        const spikePos = [-14, -4, 6, 16];
        spikePos.forEach(spX => {
            // 尖刺侧面与刃口
            envPoly(ctx, [
                [x + spX - 2, y - 12], [x + spX + 2, y - 12], 
                [x + spX + 4, y - 28]
            ], "#2b3036");
            // 高光刃面
            envPoly(ctx, [
                [x + spX - 2, y - 12], [x + spX + 4, y - 28], 
                [x + spX - 1, y - 28]
            ], "#78818a");
        });
    }

    ctx.restore();
}

function drawLoot(ctx, x, y, drop, t) {
    const baseType = drop.kind === 'part' ? 'parts' : 'rare';
    drawItemDrop(ctx, x, y, baseType, drop.rarity || 0, t);
    const id = drop.itemId || drop.partId;
    const fy = y - 12 - Math.sin(t * 3.5) * 4;
    ctx.save();
    ctx.translate(x, fy);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (id === 'refined-barrel' || id === 'barrel') {
        ctx.fillStyle = '#9da9b6';
        ctx.fillRect(-6, -2, 12, 4);
        ctx.fillStyle = '#e4e9ee';
        ctx.fillRect(-4, -2, 7, 1);
        ctx.fillStyle = '#222a31';
        ctx.beginPath(); ctx.arc(6, 0, 1.5, 0, Math.PI * 2); ctx.fill();
    } else if (id === 'extended-magazine' || id === 'magazine') {
        envPoly(ctx, [[-3,-6],[4,-4],[3,6],[-3,5]], '#687b8b', '#d5e0e8', 1);
        envLine(ctx, -2, -2, 2, -1, '#d6b46e', 1.5);
        envLine(ctx, -2, 1, 2, 2, '#d6b46e', 1.5);
    } else if (id === 'red-dot-sight' || id === 'sight') {
        ctx.fillStyle = '#66717c'; ctx.fillRect(-6, 1, 12, 3);
        ctx.strokeStyle = '#d9e0e6'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(0, -1, 4, Math.PI, 0); ctx.stroke();
        ctx.fillStyle = '#ff4141'; ctx.beginPath(); ctx.arc(0, -1, 1.6, 0, Math.PI * 2); ctx.fill();
    } else if (id === 'tactical-grip' || id === 'grip') {
        envPoly(ctx, [[-4,-5],[2,-3],[5,5],[1,6],[-3,1]], '#4c5b50', '#c5d0c2', 1);
        envLine(ctx, -1, -1, 2, 3, '#9fb09b', 1);
    } else if (id === 'poison-blade') {
        envPoly(ctx, [[-6,5],[-3,1],[6,-6],[3,2]], '#b7c4ce', '#f0f4f8', 1);
        envLine(ctx, -5, 5, -1, 1, '#6c4a35', 2.5);
        ctx.fillStyle = '#79e28a'; ctx.beginPath(); ctx.arc(3, -3, 1.8, 0, Math.PI * 2); ctx.fill();
    } else if (id === 'ember-core') {
        const glow = ctx.createRadialGradient(0,0,1,0,0,8);
        glow.addColorStop(0,'#fff4b2'); glow.addColorStop(.45,'#ff9c38'); glow.addColorStop(1,'#8c2b18');
        ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0,0,7,0,Math.PI*2); ctx.fill();
        ctx.fillStyle = '#fff8d6'; ctx.beginPath(); ctx.arc(0,-1,2,0,Math.PI*2); ctx.fill();
    } else if (id === 'bloodmoon-emblem') {
        ctx.fillStyle = '#542b72'; ctx.beginPath(); ctx.arc(0,0,7,0,Math.PI*2); ctx.fill();
        ctx.fillStyle = '#e8c6ff'; ctx.beginPath(); ctx.arc(1,-1,5,0,Math.PI*2); ctx.fill();
        ctx.fillStyle = '#542b72'; ctx.beginPath(); ctx.arc(4,-3,5,0,Math.PI*2); ctx.fill();
        ctx.fillStyle = '#f2d7ff'; ctx.beginPath(); ctx.arc(-3,3,1,0,Math.PI*2); ctx.fill();
    } else {
        ctx.fillStyle = '#fff'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('✦', 0, 0);
    }
    ctx.restore();
}
global.LastLightEnvironment = {drawTree,drawRock,drawBush,drawCrate,drawCampfire,drawTent,drawRuin,drawGroundDetail,drawItemDrop,drawBarricade,drawLoot};
})(window);
