# JS实现解释器

## 词法分析

### token.js

`TokenType`：词法单元。

`keywordIdentMap`：关键字词法单元。

`lookupIdent`：查看吃掉的字符是否为关键字，如果为关键字就返回关键字类型，反之则为普通字符。

`Token 类`：记录了记号的类型与字面量。

```js
constructor(type,literal) {
    this.type = type;
    this.literal = literal;
}
```

### lexer.js

核心词法解析实现。

```js
constructor(input) {
    this.input = input;
    this.position = 0;      // 当前字符位置（指向当前字符）
    this.readPosition = 0;  // 下一个要读取的字符位置
    this.ch = '';           // 当前查看的字符，初始化为空
    this.readChar();        // 先读取第一个字符，初始化ch
}
```

`isLetter`：通过正则表达式判断是否为字符，特别注意当传入的字符为`undefined，null`时也会返回`true`，需要进行判断。

`isNumber`：通过`parseInt`与`isNaN`函数判断吃掉的字符是否为数字。

`skipWhitespace`：判断吃掉的字符是否为空或`\n,\r,\t`并跳过。

`newToken`：构造一个记号对象。

`readChar`：判断是否为字符流末尾，并修改`position`与`readPosition`的值。

`peekChar`：通过`readPosition`预读下一个字符。

`readNumber`：通过`postion`获取`start`位置，然后循环读取，直至不为数字，然后使用`substring`从`start`开始截取到当前`position`。

`readIdentifier`：与`readNumber`同理，实现方法一致，只不过该方法用于读取字母。

`NextToken`：核心方法，先实例化一个`token`对象，然后调用`skipWhitespace`方法去掉空格等影响，通过`switch`根据吃掉的字符选择对应的处理，对一些特殊字符进行特殊处理，如：

- `=`：存在`==`，需要特殊判断。
- `!`：存在`!=`，需要特殊判断。

处理完毕后，读取下一个字符并返回一个记号。

### lexer_test.js

词法分析的测试用例。

## 语法分析

语法分析的实现是通过**普拉特解析方法**。

### utils.js

存放打印树结构的方法，以及一些通用方法，还有一些检测方法，比如`checkParserErrors，testIdentifier`。

### ast.js

存放各种语句的节点，每个节点都重构了一些方法：

- `Program`：`statements`存放所有语句块。
- `LetStatement，ReturnStatement，Identifier`等。
- `tokenLiteral`：返回字面量，`Program`是遍历语句块调用该方法。
- `getString`：将节点打印为字符串，便利输出查看。

### ast_test.js

节点生成测试用例。

### parser.js

核心类。

该文件头部声明优先级。

```js
lexer = null //记号对象
curToken = null //当前token
peekToken = null//下一个token
errors = [] //报错信息
prefixParseFns = {} //添加前缀表达式对象
infixParseFns = {} //添加中缀表达式对象
```

`curTokenIs`：判断当前`token`的`type`是否为期待值。

`peekTokenIs`：判断下一个`token`的`type`是否为期望值。

`expectPeek`：内部调用了`peekTokenIs`进行判断，判断调用`nextToken`读取下一个`token`并返回`true`，失败则调用`peekError`，返回`false`。

`getError`：获取报错信息。

`noPrefixParseFnError`：没有对应token解析函数就调用该方法生成一个错误。

`peekError`：构造报错信息并存储至`errors`数组。

`nextToken`：获取下一个`token`，并更新`peektoken`。

`parseProgram`：循环遍历，填充`statements`。

`parseStatement`：根据`type`类型选择对应类型函数解析，因为Monkey语言中，只有let跟return两种语句类型，其余为表达式。

`parseIdentifier,parseIntegerLiteral,parseBooleanLiteral.....`：解析字面量，布尔值等。

`parseExpressStatement`：解析表达式，内部调用`parseExpression`解析。

`parsePrefixExpression`：解析前缀表达式。**重点**

`parseInExpression`：解析中缀表达式。**重点**

`precedencesMap`：优先级对象表。

`peekPrecedence`：获取下一个`token`的优先级。

`curPrecedence`：获取当前`token`的优先级。

`registerPrefix`：注册前缀表达式处理函数。

`registerInfix`：注册中缀表达式处理函数。

`parseExpression`：内部根据传入类型取出`前缀或中缀`表达式内注册的函数进行处理。**重点**

```js
constructor(lexerInstance){
    this.lexer = lexerInstance
    //注册解析方法
    this.registerPrefix(TokenType.IDENT,this.parseIdentifier.bind(this))
    this.registerPrefix(TokenType.INT,this.parseIntegerLiteral.bind(this))
    //初始化curtoken跟peektoken
    this.nextToken();
    this.nextToken();
}
```

### parser_test.js

解析`token`流的测试用例，如`testLetStatements，returnStatements，testIdentifierExpression，testIntegerLiteralExpression`等。

## 求值

### object.js

对象系统。

### evaluator.js

对节点进行递归遍历，最后返回`object`中的类型。

### evaluator_test.js

存放求值的测试用例。

### builtins.js

解释器自实现内置函数

## repl.js

目前是相当于一个控制台，读取你输入的字符，打印记号流。后续应该会改，还不是最终成果。

## 概念补充

前缀运算符：`运算符<表达式>`。如：`!5、!true`。

中缀运算符：`<表达式>中缀运算符<表达式>`。如`5 + 5、10 * 5`。

**普拉特解析**：为每个运算符分配优先级数，通过递归下降的方式处理表达式。

```
			1  +  5  *  4
 优先级	    2 2.1 3  3.1
 加法左边优先级为2，右边为2.1 乘法同理
 为什么不左右一致，防止出现1-2-3 ——> 1-(2-3)这种情况出现
```

**算法基本流程：**

- 解析左侧表达式(前缀或原子表达式)
- 当遇到中缀或后缀表达式时：
  - 如果当前运算符优先级 > 前一个运算符优先级，则继续解析。
  - 否则，结束当前表达式解析。
- 调试一下`parser`流程即可熟悉。

