import {
    Identifier,
    LetStatement,
    Program,
    ReturnStatement,
    ExpressionStatement,
    IntegerLiteral,
    PrefixExpression,
    InfixExpression, BooleanLiteral, IfExpression, BlockStatement, FunctionLiteral, CallExpression, StringLiteral, ArrayLiteral, IndexExpression, HashLiteral
} from "./ast.js";
import {Token, TokenType} from "./token.js";


//定义优先级
const LOWEST = 1
const EQUALS = 2
const LESSGRETER = 3;
const SUM = 4;
const PRODUCT = 5;
const PREFIX = 6;
const CALL = 7;
const INDEX = 8;

const precedencesMap = {
    [TokenType.EQ] : EQUALS,
    [TokenType.NOT_EQ]:EQUALS,
    [TokenType.LT]:LESSGRETER,
    [TokenType.GT]:LESSGRETER,
    [TokenType.PLUS]:SUM,
    [TokenType.MINUS]:SUM,
    [TokenType.SLASH]:PRODUCT,
    [TokenType.ASTERISK]:PRODUCT,
    [TokenType.LPAREN]:CALL,
    [TokenType.LBRACKET]:INDEX,
}



class Parser{
    lexer = null
    curToken = null
    peekToken = null
    errors = []
    //使用普拉特解析方法
    //添加前缀表达式对象
    prefixParseFns = {}
    //添加中缀表达式
    infixParseFns = {}
    //添加前缀表达式
    registerPrefix(tokenType,fn){
        this.prefixParseFns[tokenType] = fn
    }
    //添加中缀表达式
    registerInfix(tokenType,fn){
        this.infixParseFns[tokenType] = fn
    }
    //
    nextToken(){
        this.curToken = this.peekToken;
        this.peekToken = this.lexer.NextToken();
    }

    constructor(lexerInstance){
        this.lexer = lexerInstance
        //注册解析方法
        this.registerPrefix(TokenType.IDENT,this.parseIdentifier.bind(this))
        this.registerPrefix(TokenType.INT,this.parseIntegerLiteral.bind(this))
        this.registerPrefix(TokenType.BANG,this.parsePrefixExpression.bind(this))
        this.registerPrefix(TokenType.MINUS,this.parsePrefixExpression.bind(this))
        this.registerPrefix(TokenType.TRUE,this.parseBooleanLiteral.bind(this))
        this.registerPrefix(TokenType.FALSE,this.parseBooleanLiteral.bind(this))
        this.registerPrefix(TokenType.LPAREN,this.parseGroupedExpression.bind(this))
        this.registerPrefix(TokenType.IF,this.parseIfExpression.bind(this))
        this.registerPrefix(TokenType.FUNCTION,this.parseFunctionLiter.bind(this))
        this.registerPrefix(TokenType.STRING,this.parseStringLiteral.bind(this))
        this.registerPrefix(TokenType.LBRACKET,this.parseArrayLiteral.bind(this))
        this.registerPrefix(TokenType.LBRACE,this.parseHashLiteral.bind(this))
        //注册中缀运算符方法
        this.registerInfix(TokenType.PLUS,this.parseInExpression.bind(this))
        this.registerInfix(TokenType.MINUS,this.parseInExpression.bind(this))
        this.registerInfix(TokenType.SLASH,this.parseInExpression.bind(this))
        this.registerInfix(TokenType.ASTERISK,this.parseInExpression.bind(this))
        this.registerInfix(TokenType.EQ,this.parseInExpression.bind(this))
        this.registerInfix(TokenType.NOT_EQ,this.parseInExpression.bind(this))
        this.registerInfix(TokenType.LT,this.parseInExpression.bind(this))
        this.registerInfix(TokenType.GT,this.parseInExpression.bind(this))
        this.registerInfix(TokenType.LPAREN,this.parseCallExpression.bind(this))
        this.registerInfix(TokenType.LBRACKET,this.parseIndexExpression.bind(this))
        //初始化curtoken跟peektoken
        this.nextToken();
        this.nextToken();
    }

    parseProgram(){
        const program = new Program();
        //一直遍历直到当前token为eof
        while(!this.curTokenIs(TokenType.EOF)){
            //解析语句
            const statement = this.parseStatement();
            if(statement != null){
                program.statements.push(statement)
            }
            this.nextToken();
        }
        return program;
    }

    parseStatement(){
        //根据type类型选择对应语句解析
        //因为Monkey语言中，只有let跟return两种语句类型，其余为表达式
        switch (this.curToken.type){
            case TokenType.LET:
                return this.parseLetStatement()
            case TokenType.RETURN:
                return this.parseReturnStatement();
            default:
                return this.parseExpressStatement();
        }
    }
    //表达式解析
    parseExpressStatement(){
        const statement = new ExpressionStatement(this.curToken);
        //LOWEST 优先级，这边建议先了解一下普拉特解析方法
        statement.expression = this.parseExpression(LOWEST)
        if(this.peekTokenIs(TokenType.SEMICOLON)){
            this.nextToken()
        }
        return statement;
    }
    //parseExpression解析表达式
    parseExpression(precedence){
        const prefixFn = this.prefixParseFns[this.curToken.type]
        if(!prefixFn){
            this.noPrefixParseFnError(this.curToken.type)
            return null;
        }
        let leftExp = prefixFn()
        while(!this.peekTokenIs(TokenType.SEMICOLON) && precedence < this.peekPrecedence()){
            const infixFn = this.infixParseFns[this.peekToken.type]
            if(!infixFn){
                return leftExp
            }
            this.nextToken();

            leftExp = infixFn(leftExp);
        }
        return leftExp
    }
    //解析前缀表达式
    parsePrefixExpression(){
        const expression = new PrefixExpression(this.curToken,this.curToken.literal);
        this.nextToken();
        expression.right = this.parseExpression(PREFIX);
        return expression;
    }
    //解析中缀表达式
    parseInExpression(left){
        const expression = new InfixExpression(this.curToken,left,this.curToken.literal)
        const precedence = this.curPrecedence();
        this.nextToken();
        expression.right = this.parseExpression(precedence);
        return expression;
    }
    //注册到前缀表达式解析标识符,返回标识符的实例
    parseIdentifier(){
        return new Identifier(this.curToken,this.curToken.literal)
    }
    //解析布尔值
    parseBooleanLiteral(){
        return new BooleanLiteral(this.curToken);
    }
    //注册到前缀表达式，整数字面量
    parseIntegerLiteral(){
        const literal = new IntegerLiteral(this.curToken);
        const value = parseInt(this.curToken.literal);
        if(isNaN(value)){
            this.errors.push(`could not parse ${this.curToken.literal} as integer`)
            return null;
        }
        literal.value = value
        return literal;
    }
    //解析return语句
    parseReturnStatement(){
        const statement = new ReturnStatement(this.curToken);

        this.nextToken();
        statement.value = this.parseExpression(LOWEST);
        if(this.peekTokenIs(TokenType.SEMICOLON)){
            this.nextToken();
        }
        return statement

    }
    //解析letstatement
    parseLetStatement(){
        //先new 一个let语句
        const statement = new LetStatement(this.curToken,null,null);
        //
        if(!this.expectPeek(TokenType.IDENT)){
            return null;
        }
        statement.name = new Identifier(this.curToken, this.curToken.literal);
        if(!this.expectPeek(TokenType.ASSIGN)){
            return null;
        }
        this.nextToken();

        statement.value = this.parseExpression(LOWEST);
        if(statement.value instanceof FunctionLiteral){
            statement.value.name = statement.name.value;
        }

        if(this.peekTokenIs(TokenType.SEMICOLON)){
            this.nextToken();
        }

        return statement;
    }
    //解析分组表达式如 (1+5) * 6
    parseGroupedExpression(){
        //往前移动一个token
        this.nextToken();
        //右括号是最低优先值，所以会在遇到右括号里面停下
        const expression = this.parseExpression(LOWEST);
        if(!this.expectPeek(TokenType.RPAREN)){
            return null;
        }
        return expression;
    }
    //解析if表达式
    parseIfExpression(){
        const expresssion = new IfExpression(this.curToken);
        //调用nextToken将指向if——>指向(
        //检查是否为左括号(
        if(!this.expectPeek(TokenType.LPAREN)){
            return null;
        }
        this.nextToken();
        //解析条件
        expresssion.condition = this.parseExpression(LOWEST);
        //判断是否为右括号)
        if(!this.expectPeek(TokenType.RPAREN)){
            return null;
        }
        if(!this.expectPeek(TokenType.LBRACE)){
            return null;
        }
        expresssion.consequence = this.parseBlockStatement();
        if(this.peekTokenIs(TokenType.ELSE)){
            this.nextToken();
            if(!this.expectPeek(TokenType.LBRACE)){
                return null;
            }
            expresssion.alternative = this.parseBlockStatement();
        }
        return expresssion;

    }
    //解析blockStatement
    parseBlockStatement(){
        const block = new BlockStatement(this.curToken);
        this.nextToken();
        while(!this.curTokenIs(TokenType.RBRACE) && !this.curTokenIs(TokenType.EOF)){
            const statement = this.parseStatement();
            if(statement){
                block.statements.push(statement)
            }
            this.nextToken();
        }
        return block;
    }
    //解析函数
    parseFunctionLiter(){
        const literal = new FunctionLiteral(this.curToken);
        if(!this.expectPeek(TokenType.LPAREN)){
            return null;
        }
        literal.parameters = this.parseFunctionParameters();

        if(!this.expectPeek(TokenType.LBRACE)){
            return null;
        }
        literal.body = this.parseBlockStatement()

        return literal;
    }
    //解析函数参数列表
    parseFunctionParameters(){
        const identifiters = [];
        //只有一个参数的情况 (a)
        if(this.peekTokenIs(TokenType.RPAREN)){
            this.nextToken();
            return identifiters;
        }
        //先读第一个
        this.nextToken();
        const ident = new Identifier(this.curToken,this.curToken.literal);
        identifiters.push(ident);
        //然后循环下一个是否为逗号
        while(this.peekTokenIs(TokenType.COMMA)){
            //跳过,
            this.nextToken();
            //读取真正的参数
            this.nextToken();
            const newIdent = new Identifier(this.curToken,this.curToken.literal);
            identifiters.push(newIdent);
        }
        if(!this.expectPeek(TokenType.RPAREN)){
            return null;
        }
        return identifiters;
    }
    //解析调用表达式
    parseCallExpression(fexp){
        const expression = new CallExpression(this.curToken,fexp);
        //后期修改，由于和解析list一样的操作便进行复用 解析调用的参数列表 进行优化。
        expression.fnArgs = this.parseExpressionList(TokenType.RPAREN);
        return expression;
    }
    //解析字符串
    parseStringLiteral(){
        return new StringLiteral(this.curToken,this.curToken.literal);

    }
    //解析数组
    parseArrayLiteral(){
        const arr = new ArrayLiteral(this.curToken);
        arr.elements = this.parseExpressionList(TokenType.RBRACKET)
        return arr;
    }
    //将数组内容解析
    parseExpressionList(end){
        //接受一个结束参数
        const list = []
        //套路类似，这是无元素情况
        if(this.peekTokenIs(end)){
            this.nextToken();
            return list;
        }
        this.nextToken()
        list.push(this.parseExpression(LOWEST))
        while(this.peekTokenIs(TokenType.COMMA)){
            this.nextToken();
            this.nextToken();
            list.push(this.parseExpression(LOWEST))
        }


        if(!this.expectPeek(end)){
            return null;
        }
        return list
    }
    //索引表达式
    parseIndexExpression(left){
        const exp = new IndexExpression(this.curToken,left);
        this.nextToken();
        exp.index = this.parseExpression(LOWEST)
        if(!this.expectPeek(TokenType.RBRACKET)){
            return null;
        }
        return exp;
    }
    //hash
    parseHashLiteral(){
        const hash = new HashLiteral(this.curToken);
        while(!this.peekTokenIs(TokenType.RBRACE)){
            this.nextToken();
            const key = this.parseExpression(LOWEST);
            if(!this.expectPeek(TokenType.COLON)){
                return null;
            }
            this.nextToken();
            const value = this.parseExpression(LOWEST)
            hash.pairs.set(key, value);
            if(!this.peekTokenIs(TokenType.RBRACE) &&
                !this.expectPeek(TokenType.COMMA)
            ){
                return null;
            }
        }

        if(!this.expectPeek(TokenType.RBRACE)){
            return null;
        }
        return hash;
    }

    //获取下一个token的优先级
    peekPrecedence(){
        const precedence = precedencesMap[this.peekToken.type]
        return precedence || LOWEST;
    }
    //获取当前token的优先级
    curPrecedence(){
        const precedence = precedencesMap[this.curToken.type];
        return precedence || LOWEST;
    }
    //判断当前type类型是否为期待
    curTokenIs(tokenType){
        return this.curToken.type === tokenType;
    }
    //判断下一个token的类型是否为期望类型
    peekTokenIs(tokenType){
        return this.peekToken.type === tokenType;
    }
    //判断下一个type是否是期待类型
    expectPeek(tokenType){
        if(this.peekTokenIs(tokenType)){
            //验证正确指向下一个token
            this.nextToken();
            return true
        }else{
            this.peekError(tokenType);
            return false;
        }
    }
    //获取报错信息
    getError(){
        return this.errors
    }
    //报错
    peekError(tokenType) {
        const msg = `expected next token to be ${tokenType}, got ${this.peekToken.type} instead`
        this.errors.push(msg)
    }
    //没有对应token解析函数就调用该方法生成一个错误
    noPrefixParseFnError(tokenType){
        const msg = `no prefix parse function for ${tokenType} found`
        this.errors.push(msg)
    }
}

export {Parser}