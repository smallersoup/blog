import { t } from "./locale.js";
// Fragments work inside math mode. The editor supplies any outer delimiters.
const tex = String.raw;

export const subjects = [
  {
    name: t("数学", "Mathematics"),
    items: [
      [t("高斯积分", "Gaussian integral"), tex`\int_{-\infty}^{\infty} e^{-x^2}\,\mathrm{d}x = \sqrt{\pi}`],
      [t("一元二次方程求根", "Quadratic formula"), tex`x_{1,2} = \frac{-b \pm \sqrt{b^2-4ac}}{2a}, \quad a \ne 0`],
      [t("欧拉恒等式", "Euler’s identity"), tex`e^{i\pi} + 1 = 0`],
      [t("二项式定理", "Binomial theorem"), tex`(x+y)^n = \sum_{k=0}^n \binom{n}{k} x^{n-k} y^k`],
      [t("指数函数的幂级数", "Exponential series"), tex`e^x = \sum_{n=0}^{\infty} \frac{x^n}{n!}`],
      [t("导数定义", "Definition of a derivative"), tex`f'(x) = \lim_{h \to 0} \frac{f(x+h)-f(x)}{h}`],
      [t("分段函数", "Piecewise function"), tex`f(x) = \begin{cases}
  -x & x < 0 \\
  x & x \ge 0
\end{cases}`],
      [t("勾股定理", "Pythagorean theorem"), tex`a^2 + b^2 = c^2`],
    ],
  },
  {
    name: t("线性代数", "Linear algebra"),
    items: [
      [t("平面旋转矩阵", "2D rotation matrix"), tex`R(\theta) = \begin{pmatrix}
  \cos\theta & -\sin\theta \\
  \sin\theta & \cos\theta
\end{pmatrix}`],
      [t("二阶行列式", "2 × 2 determinant"), tex`\begin{vmatrix} a & b \\ c & d \end{vmatrix} = ad - bc`],
      [t("线性方程组", "System of linear equations"), tex`\left\{\begin{aligned}
  2x + y &= 5 \\
  x - y &= 1
\end{aligned}\right.`],
      [t("矩阵乘法", "Matrix multiplication"), tex`\begin{bmatrix} a & b \\ c & d \end{bmatrix}
\begin{bmatrix} x \\ y \end{bmatrix}
= \begin{bmatrix} ax+by \\ cx+dy \end{bmatrix}`],
      [t("特征值方程", "Eigenvalue equation"), tex`A\mathbf{v} = \lambda\mathbf{v}, \qquad \mathbf{v} \ne \mathbf{0}`],
      [t("奇异值分解", "Singular value decomposition"), tex`A = U \Sigma V^{*}`],
    ],
  },
  {
    name: t("物理", "Physics"),
    items: [
      [t("牛顿第二定律", "Newton’s second law"), tex`\sum_i \vec{F}_i = m \vec{a}`],
      [t("万有引力", "Universal gravitation"), tex`F = G \frac{m_1 m_2}{r^2}`],
      [t("质能关系", "Mass–energy equivalence"), tex`E_0 = mc^2`],
      [t("理想气体状态方程", "Ideal gas law"), tex`pV = nRT`],
      [t("洛伦兹因子", "Lorentz factor"), tex`\gamma = \frac{1}{\sqrt{1 - v^2/c^2}}`],
      [t("麦克斯韦方程组", "Maxwell’s equations"), tex`\begin{aligned}
  \nabla \cdot \mathbf{E} &= \frac{\rho}{\varepsilon_0} \\
  \nabla \cdot \mathbf{B} &= 0 \\
  \nabla \times \mathbf{E} &= -\frac{\partial \mathbf{B}}{\partial t} \\
  \nabla \times \mathbf{B} &= \mu_0 \mathbf{J} + \mu_0\varepsilon_0 \frac{\partial \mathbf{E}}{\partial t}
\end{aligned}`],
    ],
  },
  {
    name: t("量子力学", "Quantum mechanics"),
    items: [
      [t("含时薛定谔方程", "Time-dependent Schrödinger equation"), tex`i\hbar \frac{\partial}{\partial t}\Psi(\mathbf{r},t) = \hat{H}\Psi(\mathbf{r},t)`],
      [t("狄拉克符号与叠加态", "Dirac notation and superposition"), tex`\ket{\psi} = \alpha\ket{0} + \beta\ket{1}, \quad |\alpha|^2 + |\beta|^2 = 1`],
      [t("可观测量的期望值", "Expectation of an observable"), tex`\langle A \rangle = \bra{\psi}\hat{A}\ket{\psi}`],
      [t("位置与动量对易关系", "Position–momentum commutator"), tex`[\hat{x},\hat{p}] = i\hbar \hat{I}`],
      [t("不确定性原理", "Uncertainty principle"), tex`\Delta x\,\Delta p \ge \frac{\hbar}{2}`],
      [t("谐振子能级", "Harmonic oscillator energy levels"), tex`E_n = \hbar\omega\left(n + \frac{1}{2}\right), \quad n = 0, 1, 2, \ldots`],
    ],
  },
  {
    name: t("化学", "Chemistry"),
    items: [
      [t("水的生成反应", "Formation of water"), tex`\ce{2H2 + O2 -> 2H2O}`],
      [t("酸碱中和", "Acid–base neutralization"), tex`\ce{H3O+ + OH- -> 2H2O}`],
      [t("碳酸平衡", "Carbonic acid equilibrium"), tex`\ce{CO2 + H2O <=> H2CO3 <=> H+ + HCO3-}`],
      [t("沉淀反应", "Precipitation reaction"), tex`\ce{Ag+ (aq) + Cl- (aq) -> AgCl (s)}`],
      [t("同位素标记", "Isotope notation"), tex`\ce{^{14}_{6}C}`],
      [t("浓度与单位", "Concentration and units"), tex`c = \pu{0.10 mol L^-1}`],
      [t("吉布斯自由能", "Gibbs free energy"), tex`\Delta G = \Delta H - T \Delta S`],
    ],
  },
  {
    name: t("生物学", "Biology"),
    items: [
      [t("哈代–温伯格平衡", "Hardy–Weinberg equilibrium"), tex`p^2 + 2pq + q^2 = 1, \qquad p + q = 1`],
      [t("逻辑斯谛增长模型", "Logistic growth model"), tex`\frac{\mathrm{d}N}{\mathrm{d}t} = rN\left(1 - \frac{N}{K}\right)`],
      [t("物种多样性指数", "Species diversity index"), tex`H' = -\sum_{i=1}^{S} p_i \ln p_i`],
      [t("捕食者与猎物模型", "Predator–prey model"), tex`\begin{aligned}
  \frac{\mathrm{d}x}{\mathrm{d}t} &= \alpha x - \beta xy \\
  \frac{\mathrm{d}y}{\mathrm{d}t} &= \delta xy - \gamma y
\end{aligned}`],
    ],
  },
  {
    name: t("概率统计", "Probability and statistics"),
    items: [
      [t("贝叶斯定理", "Bayes’ theorem"), tex`P(A \mid B) = \frac{P(B \mid A)P(A)}{P(B)}`],
      [t("正态分布密度", "Normal probability density"), tex`f(x) = \frac{1}{\sigma\sqrt{2\pi}}\exp\left[-\frac{(x-\mu)^2}{2\sigma^2}\right]`],
      [t("二项分布", "Binomial distribution"), tex`P(X=k) = \binom{n}{k}p^k(1-p)^{n-k}`],
      [t("样本均值与方差", "Sample mean and variance"), tex`\bar{x} = \frac{1}{n}\sum_{i=1}^{n}x_i, \qquad s^2 = \frac{1}{n-1}\sum_{i=1}^{n}(x_i-\bar{x})^2`],
      [t("方差恒等式", "Variance identity"), tex`\operatorname{Var}(X) = \mathbb{E}[X^2] - \mathbb{E}[X]^2`],
      [t("一元线性回归", "Simple linear regression"), tex`y_i = \beta_0 + \beta_1 x_i + \varepsilon_i`],
    ],
  },
  {
    name: t("计算机科学", "Computer science"),
    items: [
      [t("时间复杂度", "Time complexity"), tex`T(n) = 2T(n/2) + \Theta(n) = \Theta(n \log n)`],
      [t("斐波那契递推", "Fibonacci recurrence"), tex`F_n = F_{n-1}+F_{n-2}, \quad F_0=0,\; F_1=1,\; n \ge 2`],
      [t("德摩根律", "De Morgan’s laws"), tex`\neg(P \land Q) \iff (\neg P) \lor (\neg Q)`],
      [t("集合的分配律", "Distributive laws for sets"), tex`A \cap (B \cup C) = (A \cap B) \cup (A \cap C)`],
      [t("无向图握手定理", "Handshaking lemma"), tex`\sum_{v \in V}\deg(v) = 2|E|`],
      [t("信息熵", "Information entropy"), tex`H(X) = -\sum_{x \in \mathcal{X}} p(x)\log_2 p(x)`],
    ],
  },
  {
    name: t("人工智能", "Artificial intelligence"),
    items: [
      [t("梯度下降", "Gradient descent"), tex`\theta_{t+1} = \theta_t - \eta \nabla_{\theta} \mathcal{L}(\theta_t)`],
      [t("Sigmoid 函数", "Sigmoid function"), tex`\sigma(x) = \frac{1}{1+e^{-x}}`],
      [t("Softmax 函数", "Softmax function"), tex`\operatorname{softmax}(\mathbf{z})_i = \frac{e^{z_i}}{\sum_{j=1}^{K} e^{z_j}}`],
      [t("交叉熵损失", "Cross-entropy loss"), tex`\mathcal{L} = -\sum_{i=1}^K y_i \log \hat{y}_i`],
      [t("均方误差", "Mean squared error"), tex`\operatorname{MSE} = \frac{1}{n}\sum_{i=1}^{n}(y_i - \hat{y}_i)^2`],
      [t("缩放点积注意力", "Scaled dot-product attention"), tex`\operatorname{Attention}(Q,K,V) = \operatorname{softmax}\left(\frac{QK^{\mathsf{T}}}{\sqrt{d_k}}\right)V`],
    ],
  },
  {
    name: t("电子工程", "Electronics"),
    items: [
      [t("欧姆定律", "Ohm’s law"), tex`U = IR`],
      [t("基尔霍夫电流定律", "Kirchhoff’s current law"), tex`\sum_{k=1}^{n} I_k = 0`],
      [t("串联 RLC 阻抗", "Series RLC impedance"), tex`Z(\omega) = R + i\left(\omega L - \frac{1}{\omega C}\right)`],
      [t("RC 低通滤波器", "RC low-pass filter"), tex`H(i\omega) = \frac{1}{1+i\omega RC}`],
      [t("傅里叶变换", "Fourier transform"), tex`X(f) = \int_{-\infty}^{\infty} x(t)e^{-i2\pi ft}\,\mathrm{d}t`],
      [t("离散傅里叶变换", "Discrete Fourier transform"), tex`X_k = \sum_{n=0}^{N-1} x_n e^{-i2\pi kn/N}`],
    ],
  },
  {
    name: t("经济金融", "Economics and finance"),
    items: [
      [t("复利终值", "Compound interest"), tex`A = P\left(1 + \frac{r}{m}\right)^{mt}`],
      [t("净现值", "Net present value"), tex`\operatorname{NPV} = \sum_{t=0}^{T} \frac{C_t}{(1+r)^t}`],
      [t("年金现值", "Present value of an annuity"), tex`PV = C \frac{1-(1+r)^{-n}}{r}`],
      [t("需求价格弹性", "Price elasticity of demand"), tex`\varepsilon = \frac{\mathrm{d}Q}{\mathrm{d}P}\frac{P}{Q}`],
      [t("柯布–道格拉斯生产函数", "Cobb–Douglas production function"), tex`Y = A K^{\alpha}L^{\beta}`],
    ],
  },
  {
    name: t("天文学", "Astronomy"),
    items: [
      [t("开普勒第三定律", "Kepler’s third law"), tex`T^2 = \frac{4\pi^2 a^3}{G(M+m)}`],
      [t("逃逸速度", "Escape velocity"), tex`v_{\mathrm{esc}} = \sqrt{\frac{2GM}{r}}`],
      [t("恒星光度", "Stellar luminosity"), tex`L = 4\pi R^2 \sigma T_{\mathrm{eff}}^4`],
      [t("红移", "Redshift"), tex`z = \frac{\lambda_{\mathrm{obs}} - \lambda_{\mathrm{emit}}}{\lambda_{\mathrm{emit}}}`],
      [t("哈勃–勒梅特定律", "Hubble–Lemaître law"), tex`v = H_0 d`],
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
    name: t("常用", "Common"),
    items: [
      ["a⁄b", tex`\frac{a}{b}`], ["√", tex`\sqrt{x}`], ["ⁿ√", tex`\sqrt[n]{x}`],
      ["x²", tex`x^{2}`], ["xₙ", tex`x_{n}`], ["∑", tex`\sum_{i=1}^{n}`],
      ["∫", tex`\int_{a}^{b}`], ["lim", tex`\lim_{x \to 0}`], ["( )", tex`\left(x\right)`],
      ...glyphs("∞:infty ±:pm ×:times ≠:ne ≤:le ≥:ge ≈:approx"),
    ],
  },
  {
    name: t("希腊字母", "Greek letters"),
    items: glyphs("α:alpha β:beta γ:gamma δ:delta ε:varepsilon ϵ:epsilon ζ:zeta η:eta θ:theta ϑ:vartheta ι:iota κ:kappa λ:lambda μ:mu ν:nu ξ:xi π:pi ρ:rho σ:sigma τ:tau υ:upsilon φ:varphi ϕ:phi χ:chi ψ:psi ω:omega Γ:Gamma Δ:Delta Θ:Theta Λ:Lambda Ξ:Xi Π:Pi Σ:Sigma Υ:Upsilon Φ:Phi Ψ:Psi Ω:Omega"),
  },
  {
    name: t("运算", "Operators"),
    items: glyphs("±:pm ∓:mp ×:times ⋅:cdot ∗:ast ∘:circ ⊕:oplus ⊗:otimes ⊙:odot ∑:sum ∏:prod ∫:int ∬:iint ∭:iiint ∮:oint ∂:partial ∇:nabla ∞:infty ∠:angle ⊥:perp ∥:parallel"),
  },
  {
    name: t("关系与箭头", "Relations and arrows"),
    items: glyphs("≠:ne ≤:leq ≥:geq ≪:ll ≫:gg ≈:approx ≃:simeq ∼:sim ≡:equiv ∝:propto ≅:cong ←:leftarrow →:rightarrow ↔:leftrightarrow ⇒:Rightarrow ⇐:Leftarrow ⇔:Leftrightarrow ↦:mapsto ↑:uparrow ↓:downarrow"),
  },
  {
    name: t("集合与逻辑", "Sets and logic"),
    items: [
      ...glyphs("∈:in ∉:notin ∋:ni ⊂:subset ⊃:supset ⊆:subseteq ⊇:supseteq ∪:cup ∩:cap ∅:emptyset ∀:forall ∃:exists ∄:nexists ¬:neg ∧:land ∨:lor ∴:therefore ∵:because"),
      ["ℕ", tex`\mathbb{N}`], ["ℤ", tex`\mathbb{Z}`], ["ℚ", tex`\mathbb{Q}`],
      ["ℝ", tex`\mathbb{R}`], ["ℂ", tex`\mathbb{C}`],
    ],
  },
  {
    name: t("结构", "Structures"),
    items: [
      [t("矩阵", "Matrix"), tex`\begin{bmatrix} a & b \\ c & d \end{bmatrix}`],
      [t("行列式", "Determinant"), tex`\begin{vmatrix} a & b \\ c & d \end{vmatrix}`],
      [t("分段", "Cases"), tex`\begin{cases} x & x \ge 0 \\ -x & x < 0 \end{cases}`],
      [t("对齐", "Aligned equations"), tex`\begin{aligned} a &= b \\ c &= d \end{aligned}`],
      [t("二项式", "Binomial"), tex`\binom{n}{k}`], [t("向量", "Vector"), tex`\vec{v}`],
      [t("上横线", "Overline"), tex`\overline{x}`], [t("下横线", "Underline"), tex`\underline{x}`],
      [t("上括号", "Overbrace"), tex`\overbrace{a+b}^{n}`], [t("下括号", "Underbrace"), tex`\underbrace{a+b}_{n}`],
      [t("绝对值", "Absolute value"), tex`\left|x\right|`], [t("范数", "Norm"), tex`\left\lVert x\right\rVert`],
      [t("文本", "Text"), tex`\text{abc}`], [t("方框", "Box"), tex`\boxed{x}`],
    ],
  },
  {
    name: t("物理与化学", "Physics and chemistry"),
    items: [
      ["ℏ", tex`\hbar `], ["∂", tex`\partial `], ["∇", tex`\nabla `],
      [t("导数", "Derivative"), tex`\frac{\mathrm{d}y}{\mathrm{d}x}`], [t("偏导", "Partial derivative"), tex`\frac{\partial f}{\partial x}`],
      [t("左矢", "Bra"), tex`\bra{\psi}`], [t("右矢", "Ket"), tex`\ket{\psi}`], [t("内积", "Inner product"), tex`\langle\phi\mid\psi\rangle`],
      [t("化学式", "Chemical formula"), tex`\ce{H2O}`], [t("离子", "Ion"), tex`\ce{SO4^2-}`],
      [t("反应式", "Reaction"), tex`\ce{A + B -> C}`], [t("平衡", "Equilibrium"), tex`\ce{A <=> B}`], [t("单位", "Units"), tex`\pu{1.0 m s^-1}`],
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
