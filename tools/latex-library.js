// Fragments work inside math mode. The editor supplies any outer delimiters.
const tex = String.raw;

export const subjects = [
  {
    name: "数学",
    items: [
      ["高斯积分", tex`\int_{-\infty}^{\infty} e^{-x^2}\,\mathrm{d}x = \sqrt{\pi}`],
      ["一元二次方程求根", tex`x_{1,2} = \frac{-b \pm \sqrt{b^2-4ac}}{2a}, \quad a \ne 0`],
      ["欧拉恒等式", tex`e^{i\pi} + 1 = 0`],
      ["二项式定理", tex`(x+y)^n = \sum_{k=0}^n \binom{n}{k} x^{n-k} y^k`],
      ["指数函数的幂级数", tex`e^x = \sum_{n=0}^{\infty} \frac{x^n}{n!}`],
      ["导数定义", tex`f'(x) = \lim_{h \to 0} \frac{f(x+h)-f(x)}{h}`],
      ["分段函数", tex`f(x) = \begin{cases}
  -x & x < 0 \\
  x & x \ge 0
\end{cases}`],
      ["勾股定理", tex`a^2 + b^2 = c^2`],
    ],
  },
  {
    name: "线性代数",
    items: [
      ["平面旋转矩阵", tex`R(\theta) = \begin{pmatrix}
  \cos\theta & -\sin\theta \\
  \sin\theta & \cos\theta
\end{pmatrix}`],
      ["二阶行列式", tex`\begin{vmatrix} a & b \\ c & d \end{vmatrix} = ad - bc`],
      ["线性方程组", tex`\left\{\begin{aligned}
  2x + y &= 5 \\
  x - y &= 1
\end{aligned}\right.`],
      ["矩阵乘法", tex`\begin{bmatrix} a & b \\ c & d \end{bmatrix}
\begin{bmatrix} x \\ y \end{bmatrix}
= \begin{bmatrix} ax+by \\ cx+dy \end{bmatrix}`],
      ["特征值方程", tex`A\mathbf{v} = \lambda\mathbf{v}, \qquad \mathbf{v} \ne \mathbf{0}`],
      ["奇异值分解", tex`A = U \Sigma V^{*}`],
    ],
  },
  {
    name: "物理",
    items: [
      ["牛顿第二定律", tex`\sum_i \vec{F}_i = m \vec{a}`],
      ["万有引力", tex`F = G \frac{m_1 m_2}{r^2}`],
      ["质能关系", tex`E_0 = mc^2`],
      ["理想气体状态方程", tex`pV = nRT`],
      ["洛伦兹因子", tex`\gamma = \frac{1}{\sqrt{1 - v^2/c^2}}`],
      ["麦克斯韦方程组", tex`\begin{aligned}
  \nabla \cdot \mathbf{E} &= \frac{\rho}{\varepsilon_0} \\
  \nabla \cdot \mathbf{B} &= 0 \\
  \nabla \times \mathbf{E} &= -\frac{\partial \mathbf{B}}{\partial t} \\
  \nabla \times \mathbf{B} &= \mu_0 \mathbf{J} + \mu_0\varepsilon_0 \frac{\partial \mathbf{E}}{\partial t}
\end{aligned}`],
    ],
  },
  {
    name: "量子力学",
    items: [
      ["含时薛定谔方程", tex`i\hbar \frac{\partial}{\partial t}\Psi(\mathbf{r},t) = \hat{H}\Psi(\mathbf{r},t)`],
      ["狄拉克符号与叠加态", tex`\ket{\psi} = \alpha\ket{0} + \beta\ket{1}, \quad |\alpha|^2 + |\beta|^2 = 1`],
      ["可观测量的期望值", tex`\langle A \rangle = \bra{\psi}\hat{A}\ket{\psi}`],
      ["位置与动量对易关系", tex`[\hat{x},\hat{p}] = i\hbar \hat{I}`],
      ["不确定性原理", tex`\Delta x\,\Delta p \ge \frac{\hbar}{2}`],
      ["谐振子能级", tex`E_n = \hbar\omega\left(n + \frac{1}{2}\right), \quad n = 0, 1, 2, \ldots`],
    ],
  },
  {
    name: "化学",
    items: [
      ["水的生成反应", tex`\ce{2H2 + O2 -> 2H2O}`],
      ["酸碱中和", tex`\ce{H3O+ + OH- -> 2H2O}`],
      ["碳酸平衡", tex`\ce{CO2 + H2O <=> H2CO3 <=> H+ + HCO3-}`],
      ["沉淀反应", tex`\ce{Ag+ (aq) + Cl- (aq) -> AgCl (s)}`],
      ["同位素标记", tex`\ce{^{14}_{6}C}`],
      ["浓度与单位", tex`c = \pu{0.10 mol L^-1}`],
      ["吉布斯自由能", tex`\Delta G = \Delta H - T \Delta S`],
    ],
  },
  {
    name: "生物学",
    items: [
      ["哈代–温伯格平衡", tex`p^2 + 2pq + q^2 = 1, \qquad p + q = 1`],
      ["逻辑斯谛增长模型", tex`\frac{\mathrm{d}N}{\mathrm{d}t} = rN\left(1 - \frac{N}{K}\right)`],
      ["物种多样性指数", tex`H' = -\sum_{i=1}^{S} p_i \ln p_i`],
      ["捕食者与猎物模型", tex`\begin{aligned}
  \frac{\mathrm{d}x}{\mathrm{d}t} &= \alpha x - \beta xy \\
  \frac{\mathrm{d}y}{\mathrm{d}t} &= \delta xy - \gamma y
\end{aligned}`],
    ],
  },
  {
    name: "概率统计",
    items: [
      ["贝叶斯定理", tex`P(A \mid B) = \frac{P(B \mid A)P(A)}{P(B)}`],
      ["正态分布密度", tex`f(x) = \frac{1}{\sigma\sqrt{2\pi}}\exp\left[-\frac{(x-\mu)^2}{2\sigma^2}\right]`],
      ["二项分布", tex`P(X=k) = \binom{n}{k}p^k(1-p)^{n-k}`],
      ["样本均值与方差", tex`\bar{x} = \frac{1}{n}\sum_{i=1}^{n}x_i, \qquad s^2 = \frac{1}{n-1}\sum_{i=1}^{n}(x_i-\bar{x})^2`],
      ["方差恒等式", tex`\operatorname{Var}(X) = \mathbb{E}[X^2] - \mathbb{E}[X]^2`],
      ["一元线性回归", tex`y_i = \beta_0 + \beta_1 x_i + \varepsilon_i`],
    ],
  },
  {
    name: "计算机科学",
    items: [
      ["时间复杂度", tex`T(n) = 2T(n/2) + \Theta(n) = \Theta(n \log n)`],
      ["斐波那契递推", tex`F_n = F_{n-1}+F_{n-2}, \quad F_0=0,\; F_1=1,\; n \ge 2`],
      ["德摩根律", tex`\neg(P \land Q) \iff (\neg P) \lor (\neg Q)`],
      ["集合的分配律", tex`A \cap (B \cup C) = (A \cap B) \cup (A \cap C)`],
      ["无向图握手定理", tex`\sum_{v \in V}\deg(v) = 2|E|`],
      ["信息熵", tex`H(X) = -\sum_{x \in \mathcal{X}} p(x)\log_2 p(x)`],
    ],
  },
  {
    name: "人工智能",
    items: [
      ["梯度下降", tex`\theta_{t+1} = \theta_t - \eta \nabla_{\theta} \mathcal{L}(\theta_t)`],
      ["Sigmoid 函数", tex`\sigma(x) = \frac{1}{1+e^{-x}}`],
      ["Softmax 函数", tex`\operatorname{softmax}(\mathbf{z})_i = \frac{e^{z_i}}{\sum_{j=1}^{K} e^{z_j}}`],
      ["交叉熵损失", tex`\mathcal{L} = -\sum_{i=1}^K y_i \log \hat{y}_i`],
      ["均方误差", tex`\operatorname{MSE} = \frac{1}{n}\sum_{i=1}^{n}(y_i - \hat{y}_i)^2`],
      ["缩放点积注意力", tex`\operatorname{Attention}(Q,K,V) = \operatorname{softmax}\left(\frac{QK^{\mathsf{T}}}{\sqrt{d_k}}\right)V`],
    ],
  },
  {
    name: "电子工程",
    items: [
      ["欧姆定律", tex`U = IR`],
      ["基尔霍夫电流定律", tex`\sum_{k=1}^{n} I_k = 0`],
      ["串联 RLC 阻抗", tex`Z(\omega) = R + i\left(\omega L - \frac{1}{\omega C}\right)`],
      ["RC 低通滤波器", tex`H(i\omega) = \frac{1}{1+i\omega RC}`],
      ["傅里叶变换", tex`X(f) = \int_{-\infty}^{\infty} x(t)e^{-i2\pi ft}\,\mathrm{d}t`],
      ["离散傅里叶变换", tex`X_k = \sum_{n=0}^{N-1} x_n e^{-i2\pi kn/N}`],
    ],
  },
  {
    name: "经济金融",
    items: [
      ["复利终值", tex`A = P\left(1 + \frac{r}{m}\right)^{mt}`],
      ["净现值", tex`\operatorname{NPV} = \sum_{t=0}^{T} \frac{C_t}{(1+r)^t}`],
      ["年金现值", tex`PV = C \frac{1-(1+r)^{-n}}{r}`],
      ["需求价格弹性", tex`\varepsilon = \frac{\mathrm{d}Q}{\mathrm{d}P}\frac{P}{Q}`],
      ["柯布–道格拉斯生产函数", tex`Y = A K^{\alpha}L^{\beta}`],
    ],
  },
  {
    name: "天文学",
    items: [
      ["开普勒第三定律", tex`T^2 = \frac{4\pi^2 a^3}{G(M+m)}`],
      ["逃逸速度", tex`v_{\mathrm{esc}} = \sqrt{\frac{2GM}{r}}`],
      ["恒星光度", tex`L = 4\pi R^2 \sigma T_{\mathrm{eff}}^4`],
      ["红移", tex`z = \frac{\lambda_{\mathrm{obs}} - \lambda_{\mathrm{emit}}}{\lambda_{\mathrm{emit}}}`],
      ["哈勃–勒梅特定律", tex`v = H_0 d`],
    ],
  },
];

// Leave a space after a bare control word so the next letter stays separate.
function glyphs(entries) {
  return entries.split(/\s+/).map(entry => {
    const [symbol, command] = entry.split(":");
    return [symbol, "\\" + command + " "];
  });
}

export const symbols = [
  {
    name: "常用",
    items: [
      ["a⁄b", tex`\frac{a}{b}`], ["√", tex`\sqrt{x}`], ["ⁿ√", tex`\sqrt[n]{x}`],
      ["x²", tex`x^{2}`], ["xₙ", tex`x_{n}`], ["∑", tex`\sum_{i=1}^{n}`],
      ["∫", tex`\int_{a}^{b}`], ["lim", tex`\lim_{x \to 0}`], ["( )", tex`\left(x\right)`],
      ...glyphs("∞:infty ±:pm ×:times ≠:ne ≤:le ≥:ge ≈:approx"),
    ],
  },
  {
    name: "希腊字母",
    items: glyphs("α:alpha β:beta γ:gamma δ:delta ε:varepsilon ϵ:epsilon ζ:zeta η:eta θ:theta ϑ:vartheta ι:iota κ:kappa λ:lambda μ:mu ν:nu ξ:xi π:pi ρ:rho σ:sigma τ:tau υ:upsilon φ:varphi ϕ:phi χ:chi ψ:psi ω:omega Γ:Gamma Δ:Delta Θ:Theta Λ:Lambda Ξ:Xi Π:Pi Σ:Sigma Υ:Upsilon Φ:Phi Ψ:Psi Ω:Omega"),
  },
  {
    name: "运算",
    items: glyphs("±:pm ∓:mp ×:times ⋅:cdot ∗:ast ∘:circ ⊕:oplus ⊗:otimes ⊙:odot ∑:sum ∏:prod ∫:int ∬:iint ∭:iiint ∮:oint ∂:partial ∇:nabla ∞:infty ∠:angle ⊥:perp ∥:parallel"),
  },
  {
    name: "关系与箭头",
    items: glyphs("≠:ne ≤:leq ≥:geq ≪:ll ≫:gg ≈:approx ≃:simeq ∼:sim ≡:equiv ∝:propto ≅:cong ←:leftarrow →:rightarrow ↔:leftrightarrow ⇒:Rightarrow ⇐:Leftarrow ⇔:Leftrightarrow ↦:mapsto ↑:uparrow ↓:downarrow"),
  },
  {
    name: "集合与逻辑",
    items: [
      ...glyphs("∈:in ∉:notin ∋:ni ⊂:subset ⊃:supset ⊆:subseteq ⊇:supseteq ∪:cup ∩:cap ∅:emptyset ∀:forall ∃:exists ∄:nexists ¬:neg ∧:land ∨:lor ∴:therefore ∵:because"),
      ["ℕ", tex`\mathbb{N}`], ["ℤ", tex`\mathbb{Z}`], ["ℚ", tex`\mathbb{Q}`],
      ["ℝ", tex`\mathbb{R}`], ["ℂ", tex`\mathbb{C}`],
    ],
  },
  {
    name: "结构",
    items: [
      ["矩阵", tex`\begin{bmatrix} a & b \\ c & d \end{bmatrix}`],
      ["行列式", tex`\begin{vmatrix} a & b \\ c & d \end{vmatrix}`],
      ["分段", tex`\begin{cases} x & x \ge 0 \\ -x & x < 0 \end{cases}`],
      ["对齐", tex`\begin{aligned} a &= b \\ c &= d \end{aligned}`],
      ["二项式", tex`\binom{n}{k}`], ["向量", tex`\vec{v}`],
      ["上横线", tex`\overline{x}`], ["下横线", tex`\underline{x}`],
      ["上括号", tex`\overbrace{a+b}^{n}`], ["下括号", tex`\underbrace{a+b}_{n}`],
      ["绝对值", tex`\left|x\right|`], ["范数", tex`\left\lVert x\right\rVert`],
      ["文本", tex`\text{abc}`], ["方框", tex`\boxed{x}`],
    ],
  },
  {
    name: "物理与化学",
    items: [
      ["ℏ", tex`\hbar `], ["∂", tex`\partial `], ["∇", tex`\nabla `],
      ["导数", tex`\frac{\mathrm{d}y}{\mathrm{d}x}`], ["偏导", tex`\frac{\partial f}{\partial x}`],
      ["左矢", tex`\bra{\psi}`], ["右矢", tex`\ket{\psi}`], ["内积", tex`\langle\phi\mid\psi\rangle`],
      ["化学式", tex`\ce{H2O}`], ["离子", tex`\ce{SO4^2-}`],
      ["反应式", tex`\ce{A + B -> C}`], ["平衡", tex`\ce{A <=> B}`], ["单位", tex`\pu{1.0 m s^-1}`],
    ],
  },
];

const moreCommands = `arccos arcsin arctan arg bar begin beta big Big bigg Bigg bigcap bigcup
bigoplus bigotimes binom boldsymbol bot boxed breve cdots ce check cos cosh cot coth csc
dd ddot ddots def det dfrac displaystyle div dot dots dv ell end exp expval frac gcd hat hbar
hom iff iiint iint imath implies infty int jmath ket label langle lbrace lceil ldots left
lfloor lg lim liminf limits limsup ln log lvert lVert mathbb mathbf mathcal mathfrak mathit mathrm
mathscr mathsf mathtt max mid min mod nabla newcommand nmid nolimits norm not odot oint operatorname
overbrace overline overset partial pdv phantom pm pmod prod pu qquad quad rangle rbrace rceil ref renewcommand
rfloor right rvert rVert scriptscriptstyle scriptstyle sec setminus sin sinh sqrt stackrel substack sum sup
tag tan tanh text textbf textit textrm textstyle tfrac tilde to top underbrace underline underset varepsilon
varnothing varphi varpi varrho varsigma vartheta vec vdots widehat widetilde xleftarrow xrightarrow`;

export const commands = [...new Set([
  ...moreCommands.split(/\s+/),
  ...[...symbols, ...subjects].flatMap(group => group.items.flatMap(([, source]) =>
    Array.from(source.matchAll(/\\([a-zA-Z]+)/g), match => match[1]))),
])].sort();
