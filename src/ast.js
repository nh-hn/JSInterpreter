
class Program{
    statements = [];

    tokenLiteral(){
        if(this.statements.length > 0){
            return this.statements[0].tokenLiteral();
        }else{
            return '';
        }
    }
    //打印方法
    getString(){
        let out = '';
        //遍历所有语句并调用他们的getString方法
        for (let x of this.statements) {
            out += x.getString();
        }
        return out;
    }
}
// let 语句
class LetStatement {
    constructor(token,name,value) {
        this.token = token;
        this.name = name;
        this.value = value;
    }
    tokenLiteral() {
        return this.token.literal
    }
    getString(){
        let out = '';
        out += this.token.literal + ' ';
        out += this.name.getString();
        out += ' = ';
        if(this.value != null){
            out += this.value.getString();
        }
        out += ';'
        return out;
    }
}
// return语句
class ReturnStatement{
    constructor(token,value) {
        this.token = token;
        this.value = value;
    }
    tokenLiteral(){
        return this.token.literal
    }
    getString(){
        let out = '';
        out += this.token.literal() + ' ';
        if(this.value != null){
            out += this.value.getString();
        }
        out += ';'
        return out;
    }

}
//表达式语句
class ExpressionStatement{
    constructor(token,expression){
        this.token = token;
        this.expression = expression;
    }

    tokenLiteral(){
        return this.token.literal
    }
    getString(){
        if(this.expression != null){
            return this.expression.getString();
        }
        return ''
    }
}
//标识符ast节点
class Identifier{
    constructor(token,value) {
        this.token = token;
        this.value = value;
    }
    tokenLiteral(){
        return this.token.literal;
    }
    getString(){
        return this.value
    }
}
//整数字面量
class IntegerLiteral{
    constructor(token){
        this.token = token;
        this.value = parseInt(token.literal);
    }
    tokenLiteral(){
        return this.token.literal
    }
    getString(){
        return this.token.literal
    }
}
//前缀表达式
class PrefixExpression{
    constructor(token,operator,right){
        this.token = token;
        this.operator = operator;
        this.right = right;
    }

    tokenLiteral(){
        return this.token.literal
    }

    getString(){
        let out = '';
        out += '(';
        out += this.operator;
        out += this.right.getString();
        out += ')';
        return out;
    }

}
//中缀表达式
class InfixExpression{
    constructor(token,left,operator,right){
        this.token = token;
        this.left = left
        this.operator = operator;
        this.right = right;
    }
    tokenLiteral(){
        return this.token.literal;
    }
    getString(){
        let out = '';
        out += '(';
        out += this.left.getString();
        out += ` ${this.operator} `;
        out += this.right.getString();
        out += ')'
        return out;
    }
}
//布尔值节点
class BooleanLiteral{
    constructor(token){
        this.token = token;
        this.value = token.literal === 'true'
    }
    tokenLiteral(){
        return this.token.literal
    }
    getString(){
        return this.token.literal
    }
}
//if-else节点
class IfExpression{
    constructor(token,condition,consequence,alternative){
        this.token = token;
        this.condition = condition;
        this.consequence = consequence;
        this.alternative = alternative;
    }
    tokenLiteral(){
        return this.token.literal
    }
    getString(){
        let out = ''
        out += 'if';
        out += this.condition.getString();
        out += ' '
        out += this.consequence.getString();
        if(this.alternative){
            out += 'else'
            out += this.alternative.getString();
        }
        return out;
    }
}
//blockstatement块级语句
class BlockStatement{
    statements = []
    constructor(token) {
        this.token = token
    }
    tokenLiteral(){
        return this.token.literal;
    }
    getString(){
        let out = '';
        for (let x of this.statements) {
            out += x.getString();
        }
        return out;
    }
}
//函数节点
class FunctionLiteral{
    constructor(token,parameters,body,name) {
        this.token = token;
        this.parameters = parameters;
        this.body = body;
        this.name = name;
    }
    tokenLiteral(){
        return this.token.literal;
    }
    getString(){
        const params = this.parameters.map((p) => {
            p.getString()
        })
        let out = '';
        if(this.name !== ''){
            out += `<${this.name}>`
        }
        out += this.tokenLiteral();
        out += '('
        out += params.join(', ')
        out += ')'
        out += this.body.getString()
        return out;
    }
}
//调用节点
class CallExpression{
    constructor(token,functionExpression,fnArgs){
        this.token = token;
        this.function = functionExpression;
        this.fnArgs = fnArgs;
    }
    tokenLiteral(){
        return this.token.literal
    }
    getString(){
        const args = this.fnArgs.map((arg) => arg.getString())
        let out = ''
        out += this.function.getString();
        out += '('
        out += args.join(', ')
        out += ')'
        return out;
    }
}
//字符串字面量
class StringLiteral{
    constructor(token,value) {
        this.token = token;
        this.value = value;
    }
    tokenLiteral(){
        return this.token.literal;
    }
    getString(){
        return this.value
    }
}
//数组节点
class ArrayLiteral{
    constructor(token,elements){
        this.token = token;
        this.elements = elements;
    }
    tokenLiteral(){
        return this.token.literal
    }
    getString(){
        let out = '';
        const elementsStr = []
        for (let x of this.elements) {
            elementsStr.push(x.getString());
        }
        out += '['
        out += elementsStr.join(', ')
        out += ']'
        return out;
    }
}
//索引表达式
class IndexExpression{
    constructor(token,left,index) {
        this.token = token;
        this.left = left;
        this.index = index;
    }
    tokenLiteral(){
        return this.token.literal;
    }
    getString(){
        let out = '('
        out += this.left.getString()
        out += '['
        out += this.index.getString()
        out += '])'
        return out;
    }
}
//hash键值对
class HashLiteral {
    constructor(token) {
        this.token = token
        this.pairs = new Map()
    }

    tokenLiteral() {
        return this.token.literal
    }

    getString() {
        let out = '{"'

        const pairs = []
        for (const [key, value] of this.pairs) {
            pairs.push(key.getString() + ':' + value.getString())
        }

        out += pairs.join(', ')
        out += '"}'

        return out
    }
}

export {
    Program,
    LetStatement,
    Identifier,
    ReturnStatement,
    ExpressionStatement,
    IntegerLiteral,
    PrefixExpression,
    InfixExpression,
    BooleanLiteral,
    IfExpression,
    BlockStatement,
    FunctionLiteral,
    CallExpression,
    StringLiteral,
    ArrayLiteral,
    IndexExpression,
    HashLiteral
}