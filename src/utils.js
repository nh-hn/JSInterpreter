import {Lexer} from "../src/lexer.js";
import {Parser} from "../src/parser.js";
import {Identifier, LetStatement, IntegerLiteral, InfixExpression,BooleanLiteral} from "../src/ast.js";
import {MonkeyInteger, MonkeyBoolean, MonkeyNull, MonkeyString, MonkeyArray,MonkeyHash} from "../src/object.js";

const printExpressionTree = (testCase) => {
    const lexer = new Lexer(testCase.input);
    const parser = new Parser(lexer);
    const program = parser.parseProgram();

    const tree = program.statements[0].expression;

    const removeToken = (tree) => {
        if(tree.token){
            delete tree.token;
        }
        if(tree.left){
            removeToken(tree.left)
        }
        if(tree.right){
            removeToken(tree.right)
        }


    }

    removeToken(tree);
    console.log(
        '\n',
        testCase.input,
        '\n',
        testCase.expected,
        '\n',
        JSON.stringify(tree,null,2)
    )

}

const checkParserErrors = (parser) => {
    const errors = parser.getError()
    if(errors.length == 0){
        return
    }
    errors.forEach((msg) => {
        console.log(`parser error: ${msg}`)
    })
    throw new Error(`parser has ${errors.length} errors`)
}
//测试let语句辅助函数
const testLetStatement = (statement,name) => {
    if(statement.tokenLiteral() != 'let'){
        throw new Error(`s.TokenLiteral not 'let'. got= ${s.tokenLiteral()}`)
    }
    if(!(statement instanceof LetStatement)){
        throw new Error(`s not *ast.LetStatement. got=${typeof statement}`);
    }
    if(statement.name.value !== name){
        throw new Error(`letStatement.Name.Value not ${name}, got=${statement.name.value}`);
    }
    if(statement.name.tokenLiteral() !== name){
        throw new Error(`letStatement.Name.tokenliteral not ${name}, got=${statement.name.tokenLiteral()}`);
    }
    return true
}
//测试int类型语句辅助函数
const testIntegerLiteral = (literal, value) => {
    if (!literal instanceof IntegerLiteral) {
        throw new Error(`literal not IntegerLiteral. got=${typeof il}`)
    }

    if (literal.value !== value) {
        throw new Error(`integ.Value not ${value}. got=${literal.value}`)
    }

    if (literal.tokenLiteral() !== value.toString()) {
        throw new Error(
            `integ.TokenLiteral not ${value}. got=${literal.tokenLiteral()}`
        )
    }

    return true
}
//测试普通字面量
const testIdentifier = (expression,value) => {
    let identifier;
    if(expression instanceof  Identifier){
        identifier = expression;
    }else{
        throw new Error(`exp not identifier,got = ${identifier.value}`)
    }
    if(identifier.value !== value){
        throw new Error(`ident.Value not "${identifier.value}". got=${identifier.value}`)
    }
    if(identifier.tokenLiteral() !== value){
        throw new Error(`ident.TokenLiteral not ${value},got=${identifier.tokenLiteral()}`)
    }

    return true
}
//检查中缀表达式
const testInfixExpression = (expression,left,op,right) => {
    let opexpression;
    if(expression instanceof InfixExpression){
        opexpression = expression
    }else{
        throw new Error(`exp is not InfixExpression,got=${typeof expression}`)
    }
    if (!testLiteralExpression(opexpression.left,left)){
        return false;
    }
    if(opexpression.operator != op){
        throw new Error(`exp.op is not ${op},got =${opexpression.operator}`)
    }
    if(!testLiteralExpression(opexpression.right,right)){
        return false;
    }
    return true;
}
//测试布尔值表达式
const testBooleanLiteral = (expression, value) => {
    let booleanExpression
    if (expression instanceof BooleanLiteral) {
        booleanExpression = expression
    } else {
        throw new Error(`exp is not Boolean. got=${typeof expression}`)
    }

    if (booleanExpression.value !== value) {
        throw new Error(
            `boolean.Value not ${value}. got=${booleanExpression.value}`
        )
    }

    if (booleanExpression.tokenLiteral() !== (value ? 'true' : 'false')) {
        throw new Error(
            `boolean.TokenLiteral not ${
                value ? 'true' : 'false'
            }. got=${booleanExpression.tokenLiteral()}`
        )
    }

    return true
}
//综合检查
const testLiteralExpression = (expression,expected) => {
    switch (typeof expected){
        case "number":
            return testIntegerLiteral(expression,expected);
        case "string":
            return testIdentifier(expression,expected);
        case "boolean":
            return testBooleanLiteral(expression,expected);
        default:
            throw new Error(`type of exp not handled,got=${typeof expression}`)
    }
}

//求值测试
//测试bool数据
const testBooleanObject = (obj, expected) => {
    if (!(obj instanceof MonkeyBoolean)) {
        throw new Error(`object is not Boolean. got=${typeof obj} (${obj})`)
    }
    if (obj.value !== expected) {
        throw new Error(
            `object has wrong value. got=${obj.value}, want=${expected}`
        )
    }
    return true
}
//测试int类型
const testIntegerObject = (obj,expected) => {
    if(!obj instanceof MonkeyInteger){
        throw new Error(`obj is not Integer,got=${typeof obj}(${obj})`)
    }
    if(obj.value !== expected){
        throw new Error(`obj has wrong value got=${obj.value}`)
    }
    return true
}
//检测字符串
const testStringObject = (obj,expected) => {
    if(!(obj instanceof MonkeyString)){
        throw new Error(`obj is not String, got=${obj.constructor.name} (${
            JSON.stringify(obj)
        })`)
    }
    if(obj.value !== expected){
        throw new Error(`object has wong value,got=${obj.value},want=${expected}`)
    }
    return null;
}
//检测null类型
const testNullObject = (obj) => {
    if(!(obj instanceof MonkeyNull)){
        throw new Error(`obj is not Null got=${typeof obj}(${obj})`)
    }
    return true
}
//检查数组
const testArrayObj = (obj,expected) => {
    if(!(obj instanceof MonkeyArray)){
        console.error('Object is not array')
        return
    }
    if(obj.elements.length !== expected.length){
        console.error('Wrong number of elements')
        return;
    }
    for (let i = 0; i < expected.length; i++) {
        testIntegerObject(obj?.elements?.[i],expected[i])

    }


}
//检测二hash
function testHashObject(actual, expected) {
    if (!(actual instanceof MonkeyHash)) {
        console.error(
            `object is not Hash. got ${actual?.constructor?.name} (${JSON.stringify(
                actual
            )})`
        )
        return
    }

    if (Object.keys(actual?.pairs).length !== Object.keys(expected).length) {
        console.error(
            `hash has wrong number of Pairs. want= ${
                Object.keys(expected).length
            }, got= ${Object.keys(actual.pairs).length}`
        )
        return
    }

    for (const expectedKey in expected) {
        const pair = actual.pairs[expectedKey]
        if (!pair) {
            console.error(`no pair for given key in Pairs`)
            continue
        }

        testIntegerObject(pair, expected[expectedKey])
    }
}
//解析成AST节点
function parse(input) {
    const lexer = new Lexer(input)
    const parser = new Parser(lexer)
    return parser.parseProgram()
}

export {
    printExpressionTree,
    checkParserErrors,
    testIdentifier,
    testLetStatement,
    testIntegerLiteral,
    testInfixExpression,
    testLiteralExpression,
    testBooleanLiteral,
    testBooleanObject,
    testIntegerObject,
    testNullObject,
    testStringObject,
    testArrayObj,
    testHashObject,
    parse
}