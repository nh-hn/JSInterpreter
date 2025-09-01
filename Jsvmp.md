# JS实现编译器

## 2.1.1 以字节为开端

### code.js

**简易字节码指令编译器**

#### 1. `Instructions` 类

```js
class Instructions extends Array{
    constructor(){
        super();
    }
}
```

- 本质上就是继承了 `Array`，用来存放编译后的 **字节码序列**。
- 一个 `Instructions` 实例就是一条完整的“指令”数据（包含操作码 + 操作数）。

------

#### 2. `Opcode`（操作码枚举）

```js
const Opcode = {
    OpConstant:0,
}
```

- 定义了指令的种类，这里只有一种：
  - `OpConstant = 0`：加载常量的指令。

------

#### 3. `Definition`（操作码定义类）

```js
class Definition{
    constructor(name,operandWidths) {
        this.name = name;              // 操作码的名字（字符串形式）
        this.operandWidths = operandWidths || []; // 操作数长度数组
    }
}
```

- 每个操作码除了 **名称** 以外，还要知道它的 **操作数占多少字节**。
- 例如：`OpConstant` 需要一个 2 字节的操作数（用来存放常量表里的索引）。

------

#### 4. `definitions`（操作码定义表）

```js
const definitions = {
    [Opcode.OpConstant]:new Definition('OpConstant',[2]),
}
```

- 维护一个字典，保存所有操作码对应的定义。
- `OpConstant` 的操作数长度是 `[2]`，意思是它有 **一个操作数**，长度为 **2 字节**。

------

#### 5. `lookup(op)`（查找操作码定义）

```js
function lookup(op){
    const def = definitions[op]
    if(!def){
        throw new Error(`opcode ${op} undefined`)
    }
    return def
}
```

- 给定一个操作码（数字），返回它的定义（名称、操作数字节数）。
- 如果未定义，就抛异常。

------

#### 6. `make`（指令编译函数）

```js
function make(op,...operands){
    const def = lookup(op); // 先查操作码定义
    let instructionLen = 1; // 1 字节存放操作码
    for (let w of def.operandWidths){
        instructionLen += w; // 加上操作数长度
    }

    let instruction = new Instructions(instructionLen).fill(0);
    instruction[0] = op; // 第一个字节放操作码

    let offset = 1;
    for (let i = 0; i < operands.length; i++) {
        let o = operands[i];
        let width = def.operandWidths[i];
        switch (width){
            case 2:
                // 2 字节操作数 → 转换成大端字节序
                let view = new DataView(new ArrayBuffer(2));
                view.setUint16(0,o,false); // false = big-endian
                for (let j=0; j < 2;j++){
                    instruction[offset + j] = view.getUint8(j)
                }
                break;
        }
        offset += width;
    }
    return instruction
}
```

流程：

1. 计算该条指令需要多少字节（操作码 + 操作数）。
2. 创建一个 `Instructions` 数组来存放字节码。
3. 第一字节存 **操作码**。
4. 依次把操作数写进去（支持多字节操作数，这里例子是 2 字节大端）。

------

✅ **总结功能**：
 这段代码的作用是：
 **定义一套操作码（Opcode），并提供 `make` 函数将操作码 + 操作数组装成字节码序列（Instructions），以便在虚拟机里运行。**

换句话说，它是一个 **“汇编器/指令编码器”**，把高级指令（`OpConstant 65534`）转成底层字节码（`[0,255,254]`）。

### code_test.js

测试代码，验证 `make` 函数能否正确把 **指令 + 操作数** 编译成字节码数组。

## 概念补充

虚拟机与CPU运行类似，**取指——解码——执行**。

指令 / 字节码：操作数 + 操作码。

```
源语言——词法分析——语法分析——AST——字节码——vm执行
```

编译时：虚拟机执行前。常量就是指在编译时就确定的值。

执行时：虚拟机执行中。

## 节点编译原理

### 变量声明

有操作数，先编译右节点，由于存在作用域问题，需要构造一个`SymbolTable`，通过其`define`方法，定义`name,scope,索引`，最后返回一个`symbol`，编译指令时操作数为返回的`symbol.index`。

`OpGetGlobal`先获取`identifier`的值，然后通过`symbolTable`的`resolve`方法获取之前存储的`symbol`，操作数为获取到的`symbol.index`。

### IF节点

先判断节点类型，然后编译条件，条件编译完后，生成一个`jumpNotTrue`指令占位，然后编译`consequence`，编译完成后将返回的指令长度写入之前占位的地方，同理生成一个`OpJump`指令，编译`alternative`，编译完后将指令长度写入`OpJump`处。

`JumpNotTrue`是当条件为假时，跳转至else分支的开头。

`Jump`是当条件为真时，跳过`else`分支。

### 字符串，整数

字符串值从编译到允许不会发生改变，所以视为常量表达式。

判断传入的节点，然后取出`value`，然后封装类，将其添加到常量池，根据返回索引生成常量指令`OpConstant`。

### 数组

复合类型，定义`OpArray`，操作数为数组的长度。

判断传入的节点类型，然后循环编译数组`elements`，编译完成后，将`elements`的长度作为操作数生成指令。

### 哈希表

跟数组一样，哈希表的值编译时无法确定，哈希表由表达式键值构成，先取出所有的key，并排序(不一定)，然后循环先编译`key`，再编译`value`，最后生成指令，操作数是哈希表key * 2，因为是key跟value。

### 索引运算符

通过索引访问数组的元素，传入后会是一个索引表达式，先编译object，然后编译属性，最后生成一个指令，无操作数。

### 二元运算符

无操作数，会先依次编译左右节点，最后生成一个运算指令`OpAdd....`。

### 一元表达式

无操作数，先编译右节点，然后编译运算符，生成一个指令。

### 函数

**函数的声明可将其视为常量**

#### 函数表示

在`object`定义一个新的类及类型，`CompiledFunction`构造函数传入的是函数编译后的字节码。

#### 执行函数操作码

定义一个`OpCall`作为函数调用指令，简易**函数调用约定**先通过`OpConstant`把函数名压入栈，然后`OpCall`调用函数。

在`Monkey`语言中，作为函数会有默认返回值`null`，隐式返回与显示返回，定义`OpReturnValue,OpReturn`指令。

```
fn(){ 5+ 10 } //隐式返回，返回最后一条语句
fn(){return 5 + 10}//显示返回
```

#### 实现作用域

重构`Compiler`类，新增一个编译作用域`CompilationScope`，记录当前作用域的`instructions、lastinstruction、previousinstruction`；在`Compiler`类中`new CompilationScope `作为主作用域，并将其存放到`this.scopes`中，初始化`scopeIndex`的值。

新增`enterScope、leaveScope`，前者为创造新作用域并将新作用域存放至`this.scopes`，`scopeIndex++`，后者则是在离开新作用域时销毁并返回最后一条指令，`this.scopes.slice`，`scopeIndex--`。

同时重构原先使用默认作用域的函数，将其添加上作用域的属性。

#### 编译函数字面量

先`enterScope`创建作用域，然后编译函数`body`，判断最后一条指令是否为`OpPop(隐式返回)`，如果是则编译为`OpReturnValue`，如果为空函数体，则编译为`OpReturn`，如果是显示返回，则编译`OpReturnValue`。最后销毁函数作用域，将函数字节码传入`new CompiledFunction`，将其放入常量池，返回索引后，编译为常量语句。

#### 编译函数调用

将函数常量压栈，然后`OpCall`指令调用，两种情况：匿名函数，具名函数。

判断是否为`Call`类型，先编译`node.function`，然后生成一个`OpCall`指令。

#### 实现栈帧及vm调用

构造一个`Frame`类，内部存放函数的字节码与指针指针。初始化`VM`时生成主函数栈帧，存放主字节码，函数调用时获取函数字面量，生成一个新栈帧，运行结束后，`popFrame、popReturnValue`，将返回值放入栈。

#### 局部绑定操作码

新增`OpsetLocal、OpgetLocal`操作码，操作数为 1 字节，新增一个`readUint8`读取该操作数，`make，readOperands`中新增`case 1`。

#### 扩展符号表

`SymbolTable`中新增`LOCAL`作用域，构造器添加一个参数`outer`作为外部作用域传入，修改`resolve、define`方法，前者添加判断`symbol`能否取到，取不到就继续向外层作用域取；后者添加判断是否存在外层作用域，如果存在，构造的变量作用域为`LOCAL`。

#### 编译局部绑定

修改`enterScope、leaveScope`方法，前者在最后要`new`一个新的作用域并将当前作用域传入作为父亲，后者离开时将当前作用域赋值为父作用域，相当于离开子作用域进入父作用域，在`letStatement`与`identifier`节点添加判断，是否为`GLOBAL`作用域，如果是编译为`OpSetGlOBAL\Get`，反之`OpSetLocal\Get`。

#### vm实现局部绑定

**核心思想：获取函数编译后的局部变量数量，保存函数字面量的栈指针，为栈开辟一部分空间用来存储，在函数离开时，将栈指针指向函数字面量栈指针位置 - 1，这样不仅销毁了函数并且还将局部绑定销毁，十分巧妙**

`CompiledFunction`的构造器新增局部绑定的数量`numlocals`，`Compiler`的`FunctionLiteral`编译`body`后，记录`numlocals`，`frame`新增一个`basePointer`记录函数栈指针，在`VM`执行`OpCall`时构造的`Frame`传入`this.sp`。

`OpSetLocal/Get`从`frame.basePointer + 索引`处存储/获取。

![image-20250828145728450](F:\COURSE-MONKEY-JS\image-20250828145728450.png)

#### 编译函数参数调用

给`Opcall`加一个 1 字节操作数，`Compiler`中，遍历`fnArgs`编译参数，操作数为`fnArgs`的长度。

`VM`中则是在`Opcall`添加跳过处理第一个字节，因为第一个字节为参数数量。

#### 将引用解析为参数

在`Compiler`的`FunctionLiteral`节点先解析参数，遍历`node.paramers`，并且`SymbolTable.defin`一下。

#### 虚拟机中的参数

还是原来的思想，把参数也放到栈空间，`Opcall new Frame(fn,this.sp-numargs)`，坑点栈别调太小，我找半天原来是因为我的栈设置为5了。

![image-20250828164215712](F:\COURSE-MONKEY-JS\image-20250828164215712.png)

### 闭包

**闭包就是函数 + 函数能访问的外部变量的组合**

当一个函数可以记住并访问它所在作用域的变量时，即使这个函数在该作用域外被调用，这些函数依然可以访问那些变量，这就形成了闭包。

JavaScript 的作用域是 **词法作用域**（Lexical Scope），函数在定义时就确定了能访问哪些变量。当函数被返回到外部并在外部执行时，JavaScript 引擎会保留它所需要的外部变量，这样函数才能正常运行。这个保留变量的过程就是闭包。

```js
function outer() {
  let count = 0; // 外部变量

  function inner() {
    count++;
    console.log(count);
  }

  return inner; // 返回内部函数
}

let fn = outer(); // 执行 outer 得到 inner
fn(); // 1
fn(); // 2
fn(); // 3

```

在`Objcet.js`添加一个新的类`Closure`，在`SymbolTable`添加`defineFree`方法，同时修改`resolve`方法，当进入一个函数后要取值时，如果不是全局或内置，则将其`local`定义为`free`自由变量。在`Identifier`节点判断如果是自由变量就生成`OpGetFree`。

修改`FunctionLiteral`，将`freeSymbols`遍历生成指令，最后生成一个`OpClosure`指令，操作数是常量索引及`free`变量的数量。

#### 执行闭包

在`VM`中，初始化时生成一个`Closure`闭包，放入`Frame`中，作为主函数，在`OpClosure`处，读取常量索引与自由变量数量，传入`pushClosure`，将自由变量存储至`free`数组，`new`一个`Closure`，并将该`closure`入栈。调用时，通过`sp`指针的移动获取到函数字面量，判断是否为闭包，如果是`new`一个新`Frame`，并将`sp`更新。

```
free[i] = this.stack[this.sp - numFree + i];
```

#### 递归调用

先定义变量名，然后编译变量节点的内容。遇到调用自己的时候，会出现问题，需要记录函数的名字，在编译`FunctionLiteral`时，如果存在名字就`defineFunctionName`，在`SymbolTable`中新增`Function`，`loadSymbol`时判断并生成一个`OpCurrentClosure`。在`vm`中执行时，将当前的`this.currentFrame().cl`取出入栈。
