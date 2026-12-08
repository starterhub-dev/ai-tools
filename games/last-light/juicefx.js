/**
 * ============================================================================
 * 《余烬·最后防线》- JuiceFX 打击感与光影特效模块
 * ============================================================================
 * 
 * 集成说明 (Integration Instructions):
 * 1. 实例化: const juice = new JuiceFX(canvasWidth, canvasHeight);
 * 2. 游戏主循环 Update:
 *    const { isFrozen } = juice.update(dt);
 *    if (isFrozen) return; // hitstop 触发时冻结游戏主体逻辑 update
 * 3. 游戏主循环 Draw (按渲染层级顺序):
 *    a. juice.applyShake(ctx); // 开启屏幕震动变换
 *    b. [绘制地图/背景]
 *    c. juice.drawBlood(ctx);  // 绘制地面持久血痕
 *    d. [绘制角色/敌人]: 使用 juice.drawWithFlash(ctx, entityDrawFn, entity.flashTimer) 实现受击闪白
 *    e. juice.drawParticles(ctx); // 绘制粒子
 *    f. juice.restoreShake(ctx); // 还原屏幕震动变换
 *    g. [光影层]: juice.drawNightMask(ctx, width, height, holes);
 *                 juice.drawCampfireLight(ctx, campfireX, campfireY, totalTime);
 *    h. [UI/前景层]: juice.drawDamageNumbers(ctx);
 *                    juice.drawVignette(ctx, width, height);
 */

class JuiceFX {
    constructor(width = 800, height = 600) {
        this.width = width;
        this.height = height;

        // 1) Hitstop 顿帧
        this.hitstopTimer = 0;

        // 2) Trauma 屏幕震动
        this.trauma = 0;
        this.maxOffset = 14;
        this.shakeX = 0;
        this.shakeY = 0;

        // 4) 粒子系统 & 离屏血痕 Canvas
        this.particles = [];
        this.bloodCanvas = document.createElement('canvas');
        this.bloodCanvas.width = width;
        this.bloodCanvas.height = height;
        this.bloodCtx = this.bloodCanvas.getContext('2d');
        this.bloodCount = 0;
        this.maxBloodDecals = 100;

        // 5) 伤害数字
        this.damageNumbers = [];

        // 6) 受击红屏
        this.vignetteTimer = 0;
        this.vignetteMaxDuration = 0.25;

        // 8) 夜幕离屏 Canvas (优化 performance & 避免擦除主画布内容)
        this.nightCanvas = document.createElement('canvas');
        this.nightCanvas.width = Math.max(1, typeof window !== 'undefined' ? window.innerWidth : width);
        this.nightCanvas.height = Math.max(1, typeof window !== 'undefined' ? window.innerHeight : height);
        this.nightCtx = this.nightCanvas.getContext('2d');
    }

    /** 重置/调整画布尺寸 */
    resize(width, height) {
        this.width = width;
        this.height = height;
        this.bloodCanvas.width = width;
        this.bloodCanvas.height = height;
    }

    resizeViewport(width, height) {
        if (this.nightCanvas.width !== width) this.nightCanvas.width = width;
        if (this.nightCanvas.height !== height) this.nightCanvas.height = height;
    }

    reset() {
        this.hitstopTimer = 0;
        this.trauma = 0;
        this.shakeX = 0;
        this.shakeY = 0;
        this.vignetteTimer = 0;
        this.particles.length = 0;
        this.damageNumbers.length = 0;
        this.bloodCtx.clearRect(0, 0, this.width, this.height);
        this.bloodCount = 0;
    }

    // =========================================================================
    // 触发器接口 (Triggers)
    // =========================================================================

    /** 1) 触发顿帧 (默认 35ms) */
    hitstop(ms = 35) {
        this.hitstopTimer = ms / 1000;
    }

    /** 2) 增加 Trauma 震动强度 (0~1) */
    addTrauma(amount) {
        this.trauma = Math.min(1.0, this.trauma + amount);
    }

    /** 4) 生成粒子系统 (dir 为弧度, isBlood 表示是否可沉淀为地面血痕) */
    spawnParticles(x, y, dir, color, count = 8, isBlood = false) {
        for (let i = 0; i < count; i++) {
            const spread = (Math.random() - 0.5) * Math.PI * 0.6; // 扩散角
            const angle = dir + spread;
            const speed = 100 + Math.random() * 200; // 100~300px/s
            this.particles.push({
                x, y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                color,
                life: 0.3,
                maxLife: 0.3,
                radius: 2 + Math.random() * 3,
                isBlood
            });
        }
    }

    /** 5) 生成弹出伤害数字 */
    spawnDamageNumber(x, y, val) {
        this.damageNumbers.push({
            x: x + (Math.random() - 0.5) * 10,
            y,
            val,
            life: 0.75,
            maxLife: 0.75,
            scale: 1.35
        });
    }

    /** 6) 触发受击红屏 */
    triggerDamageVignette() {
        this.vignetteTimer = this.vignetteMaxDuration;
    }

    // =========================================================================
    // 逻辑更新 (Update Loop)
    // =========================================================================

    /**
     * 主更新逻辑
     * @param {number} dt 帧间隔时间 (秒)
     * @returns {{isFrozen: boolean}} 若 hitstop 生效则 isFrozen 为 true，外部应跳过实体逻辑更新
     */
    update(dt) {
        // 1) 处理 Hitstop 冻结
        if (this.hitstopTimer > 0) {
            this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
            if (this.hitstopTimer > 0) return { isFrozen: true };
        }

        // 2) Trauma 震动计算与衰减 (1.5 / 秒)
        if (this.trauma > 0) {
            this.trauma = Math.max(0, this.trauma - 1.5 * dt);
            const shake = this.trauma * this.trauma; // trauma^2
            this.shakeX = this.maxOffset * shake * (Math.random() * 2 - 1);
            this.shakeY = this.maxOffset * shake * (Math.random() * 2 - 1);
        } else {
            this.shakeX = 0;
            this.shakeY = 0;
        }

        // 6) 红屏渐隐
        if (this.vignetteTimer > 0) {
            this.vignetteTimer = Math.max(0, this.vignetteTimer - dt);
        }

        // 4) 粒子更新
        for (let i = this.particles.length - 1; i >= 0; i--) {
            const p = this.particles[i];
            p.life -= dt;
            p.x += p.vx * dt;
            p.y += p.vy * dt;

            // 若为血滴粒子且生命耗尽，概率在离屏 Canvas 留下地表血痕
            if (p.life <= 0) {
                if (p.isBlood) {
                    this._drawBloodDecal(p.x, p.y, p.radius * 1.2, p.color);
                }
                this.particles.splice(i, 1);
            }
        }

        // 5) 伤害数字更新
        for (let i = this.damageNumbers.length - 1; i >= 0; i--) {
            const d = this.damageNumbers[i];
            d.life -= dt;
            d.y -= (34 / d.maxLife) * dt; // 0.75s 上漂 34px
            // 弹性缩放渐变：从 1.35 回弹至 1.0
            const progress = 1 - (d.life / d.maxLife);
            d.scale = 1.35 - 0.35 * progress;

            if (d.life <= 0) {
                this.damageNumbers.splice(i, 1);
            }
        }

        return { isFrozen: false };
    }

    // =========================================================================
    // 离屏血痕管理
    // =========================================================================

    _drawBloodDecal(x, y, radius, color) {
        if (this.bloodCount >= this.maxBloodDecals) {
            // 超出上限时淡化清理旧血迹 ( destination-out 整体削减透明度 )
            this.bloodCtx.save();
            this.bloodCtx.globalCompositeOperation = 'destination-out';
            this.bloodCtx.fillStyle = 'rgba(0, 0, 0, 0.2)';
            this.bloodCtx.fillRect(0, 0, this.width, this.height);
            this.bloodCtx.restore();
            this.bloodCount = Math.floor(this.maxBloodDecals * 0.8);
        }

        this.bloodCtx.save();
        this.bloodCtx.fillStyle = color || '#880000';
        this.bloodCtx.beginPath();
        // 绘制椭圆或不规则形态血痕
        this.bloodCtx.ellipse(x, y, radius, radius * (0.5 + Math.random() * 0.5), Math.random() * Math.PI, 0, Math.PI * 2);
        this.bloodCtx.fill();
        this.bloodCtx.restore();

        this.bloodCount++;
    }

    // =========================================================================
    // 渲染辅助与绘制 (Render Functions)
    // =========================================================================

    /** 应用屏幕震动偏移 */
    applyShake(ctx) {
        ctx.save();
        ctx.translate(this.shakeX, this.shakeY);
    }

    /** 还原屏幕震动偏移 */
    restoreShake(ctx) {
        ctx.restore();
    }

    /** 3) 命中闪白绘制辅助函数 (timer 单位 ms) */
    drawWithFlash(ctx, drawFn, timer) {
        ctx.save();
        const oldFilter = ctx.filter || 'none';
        try {
            if (timer > 0) ctx.filter = 'brightness(0) invert(1)';
            drawFn(ctx);
        } finally {
            ctx.filter = oldFilter;
            ctx.restore();
        }
    }

    /** 绘制地面持久血痕 */
    drawBlood(ctx) {
        ctx.drawImage(this.bloodCanvas, 0, 0);
    }

    /** 4) 绘制粒子系统 */
    drawParticles(ctx) {
        ctx.save();
        for (const p of this.particles) {
            const alpha = Math.max(0, p.life / p.maxLife);
            ctx.globalAlpha = alpha;
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
    }

    /** 5) 绘制伤害数字 */
    drawDamageNumbers(ctx, offsetX = 0, offsetY = 0) {
        ctx.save();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = '900 16px "Arial Black", sans-serif';

        for (const d of this.damageNumbers) {
            const alpha = Math.max(0, d.life / d.maxLife);
            ctx.save();
            ctx.translate(d.x - offsetX, d.y - offsetY);
            ctx.scale(d.scale, d.scale);
            
            ctx.fillStyle = `rgba(255, 220, 0, ${alpha})`;
            ctx.strokeStyle = `rgba(0, 0, 0, ${alpha})`;
            ctx.lineWidth = 3;
            
            ctx.strokeText(d.val, 0, 0);
            ctx.fillText(d.val, 0, 0);
            ctx.restore();
        }
        ctx.restore();
    }

    /** 6) 绘制受击红屏 */
    drawVignette(ctx, w = this.width, h = this.height) {
        if (this.vignetteTimer <= 0) return;

        const alpha = (this.vignetteTimer / this.vignetteMaxDuration) * 0.35;
        const rx = w / 2;
        const ry = h / 2;
        const outerRadius = Math.sqrt(rx * rx + ry * ry);

        ctx.save();
        const grad = ctx.createRadialGradient(rx, ry, outerRadius * 0.3, rx, ry, outerRadius);
        grad.addColorStop(0, 'rgba(255, 0, 0, 0)');
        grad.addColorStop(1, `rgba(255, 0, 0, ${alpha})`);

        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
    }

    /** 7) 绘制营火呼吸灯 (t 为累计时间秒) */
    drawCampfireLight(ctx, x, y, t) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';

        const R = 180 + Math.sin(t * 8) * 8 + (Math.random() * 4 - 2);
        const grad = ctx.createRadialGradient(x, y, 0, x, y, Math.max(0, R));
        
        grad.addColorStop(0, '#ffaa33');
        grad.addColorStop(0.6, 'rgba(255, 68, 0, 0.267)'); // #ff440044
        grad.addColorStop(1, 'transparent');

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(x, y, Math.max(0, R), 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }

    /** 8) 夜幕挖孔 (holes: [{x, y, r}]) */
    drawNightMask(ctx, w = this.width, h = this.height, holes = [], opacity = 0.85) {
        this.resizeViewport(w, h);
        const nCtx = this.nightCtx;

        // 1. 清空并填充夜幕全屏色
        nCtx.clearRect(0, 0, w, h);
        nCtx.save();
        nCtx.fillStyle = `rgba(6, 12, 32, ${Math.max(0, Math.min(0.85, opacity))})`;
        nCtx.fillRect(0, 0, w, h);

        // 2. destination-out 模式挖孔擦除
        nCtx.globalCompositeOperation = 'destination-out';
        for (const hole of holes) {
            const grad = nCtx.createRadialGradient(hole.x, hole.y, 0, hole.x, hole.y, hole.r);
            grad.addColorStop(0, 'rgba(0,0,0,1)');
            grad.addColorStop(0.8, 'rgba(0,0,0,0.8)');
            grad.addColorStop(1, 'transparent');

            nCtx.fillStyle = grad;
            nCtx.beginPath();
            nCtx.arc(hole.x, hole.y, hole.r, 0, Math.PI * 2);
            nCtx.fill();
        }

        // 3. source-over 叠暖光边缘
        nCtx.globalCompositeOperation = 'source-over';
        for (const hole of holes) {
            const grad = nCtx.createRadialGradient(hole.x, hole.y, hole.r * 0.2, hole.x, hole.y, hole.r);
            grad.addColorStop(0, 'rgba(255, 180, 80, 0.15)');
            grad.addColorStop(1, 'rgba(0, 0, 0, 0)');

            nCtx.fillStyle = grad;
            nCtx.beginPath();
            nCtx.arc(hole.x, hole.y, hole.r, 0, Math.PI * 2);
            nCtx.fill();
        }
        nCtx.restore();

        // 4. 将夜幕图层绘制回主 Canvas
        ctx.drawImage(this.nightCanvas, 0, 0, w, h);
    }

    // =========================================================================
    // 9) 程序化动画辅助函数 (Procedural Animation Helpers)
    // =========================================================================

    /** 行走起伏计算 walkBob(t) */
    static walkBob(t) {
        return Math.abs(Math.sin(t * 14)) * 4;
    }

    /** 创建 Squash 形变状态对象 */
    static createSquashState() {
        return { scaleX: 1, scaleY: 1, vx: 0, vy: 0 };
    }

    /** 触发 Squash 受击挤压形变 (如 sx=1.4, sy=0.6) */
    static applySquashImpulse(state, sx = 1.3, sy = 0.7) {
        state.scaleX = sx;
        state.scaleY = sy;
    }

    /** 更新 Squash 弹簧恢复物理 (可在实体 update 中调用) */
    static updateSquash(state, dt, k = 300, b = 12) {
        // 弹簧力: F = -k * x - b * v
        const ax = -k * (state.scaleX - 1) - b * state.vx;
        const ay = -k * (state.scaleY - 1) - b * state.vy;

        state.vx += ax * dt;
        state.vy += ay * dt;

        state.scaleX += state.vx * dt;
        state.scaleY += state.vy * dt;
    }

    /** 创建枪管反冲 Recoil 状态对象 */
    static createRecoilState() {
        return { offset: 0, velocity: 0 };
    }

    /** 触发反冲后坐力 */
    static applyRecoilImpulse(state, force = 12) {
        state.velocity += force;
    }

    /** 更新反冲恢复物理 */
    static updateRecoil(state, dt, stiffness = 400, damping = 20) {
        const a = -stiffness * state.offset - damping * state.velocity;
        state.velocity += a * dt;
        state.offset += state.velocity * dt;
    }
}

if (typeof window !== 'undefined') window.JuiceFX = JuiceFX;
else if (typeof globalThis !== 'undefined') globalThis.JuiceFX = JuiceFX;
