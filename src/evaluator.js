import {ArrayLiteral, BlockStatement, BooleanLiteral, CallExpression, ExpressionStatement, FunctionLiteral, HashLiteral, Identifier, IfExpression, IndexExpression, InfixExpression, IntegerLiteral, LetStatement, PrefixExpression, Program, ReturnStatement, StringLiteral} from "./ast.js";
import {MonkeyBoolean, MonkeyInteger, MonkeyNull, MonkeyReturnValue, MonkeyObjectType, MonkeyError, MonkeyEnvironment, MonkeyFunction, MonkeyString, MonkeyBuiltin, MonkeyArray, MonkeyHash} from "./object.js";
import {Token, TokenType} from "./token.js";
import {getBuiltinByName} from "./builtins.js"




const builtins = {
    len: getBuiltinByName('len'),
    first: getBuiltinByName('first'),
    last: getBuiltinByName('last'),
    rest: getBuiltinByName('rest'),
    push: getBuiltinByName('push'),
    puts: getBuiltinByName('puts'),
}






//为了节省内存空间，因为每次都是true或false没必要一直new
const singleTrue = new MonkeyBoolean(true);
const singleFalse = new MonkeyBoolean(false);
const singleNUll = new MonkeyNull();


function isTrue(bool){
    return bool ? singleTrue : singleFalse;
}
export function newMonkeyError(msg){
    return new MonkeyError(msg)
}
export function newEnvironment(){
    return new MonkeyEnvironment();
}
function newEncloseenv(outer){
    return new MonkeyEnvironment(outer)
}
function isError(obj){
    return obj && obj.type() === MonkeyObjectType.ERROR
}


//statements内所有语句块进行遍历
function evalStatements(statements,env){
    let result;
    for (let statement of statements){
        result = evalMonkey(statement,env)
        //遇到return就返回return的实例，这样不管怎么嵌套都能成功返回
        if(result && result.type() === MonkeyObjectType.RETURN_VALUE){
            return result;
        }else if(result && result.type() === MonkeyObjectType.ERROR){
            return result;
        }
    }
    return result
}
//program
function evalProgram(statements,env){
    let result;
    for (let statement of statements){
        result = evalMonkey(statement,env)
        if(result instanceof MonkeyReturnValue){
            return result.value;
        }else if(result instanceof MonkeyError){
            return result;
        }
    }
    return result
}
//前缀表达式衍生
function evalBangOpExp(rig){
    switch(rig.value){
        case true:
            return singleFalse;
        case false:
            return singleTrue;
        case null:
        case undefined:
            return singleTrue;
        default:
            return singleFalse;

    }
}
function evalMinusOpExp(rig){
    if(rig.type() !== MonkeyObjectType.INTEGER){
        return newMonkeyError(`unknown operator: -${rig.type()}`)
    }
    return new MonkeyInteger(-rig.value);
}
//对前缀表达式的处理
function evalPrefixExpression(op,right){
    switch(op){
        case TokenType.BANG:
            return evalBangOpExp(right);
        case TokenType.MINUS:
            return evalMinusOpExp(right);
        default:
            return newMonkeyError(`unknown operator: ${op}${right.type()}`);
    }

}
//中缀表达式处理
function evalInfixExp(op,left,rig){
    if(left.type() === MonkeyObjectType.INTEGER &&
        rig.type() === MonkeyObjectType.INTEGER
    ){
        return evalIntegerInfixExp(op,left,rig)
    }
    if(left.type() === MonkeyObjectType.STRING &&
        rig.type() === MonkeyObjectType.STRING
    ){
        return evalStringInfixExp(op,left,rig)
    }
    //在monkey语言中，因为如果两边都是bool那就只有true和false单例所以可以直接判断
    switch (true){
        case op === TokenType.EQ:
            return isTrue(left === rig)
        case op === TokenType.NOT_EQ:
            return isTrue(left !== rig)
        case left.type !== rig.type:
            return newMonkeyError(`type mismatch: ${left.type()} ${op} ${rig.type()}`)
        default:
            return newMonkeyError(`unknown operator: ${left.type()} ${op} ${rig.type()}`)
    }
}
//中缀表达式延申
function evalStringInfixExp(op,left,rig){
    if(op !== TokenType.PLUS){
        return newMonkeyError(`unknown operator: ${left.type()} ${op} ${rig.type()}`)
    }
    return new MonkeyString(left.value + rig.value);
}
function evalIntegerInfixExp(op,left,rig){
    const l_val = left.value;
    const r_val = rig.value;
    switch (op){
        case TokenType.PLUS:
            return new MonkeyInteger(l_val + r_val)
        case TokenType.MINUS:
            return new MonkeyInteger(l_val - r_val)
        case TokenType.ASTERISK:
            return new MonkeyInteger(l_val * r_val)
        case TokenType.SLASH:
            return new MonkeyInteger(l_val / r_val)
        case TokenType.LT:
            return isTrue(l_val < r_val)
        case TokenType.GT:
            return isTrue(l_val > r_val)
        case TokenType.EQ:
            return isTrue(l_val === r_val)
        case TokenType.NOT_EQ:
            return isTrue(l_val !== r_val)
        default:
            return newMonkeyError(`type mismatch: ${left.type()} ${op} ${rig.type()}`)
    }
}
//if处理
function isTruthy(cdt){
    if(cdt instanceof MonkeyInteger && cdt.value !== 0){
        return true
    }
    switch (cdt){
        case singleTrue:
            return true;
        case singleNUll:
        case singleFalse:
        default:
            return false;
    }
}
function evalIfExpression(node,env){
    const condition = evalMonkey(node.condition,env)
    if(isError(condition)){
        return condition
    }

    if(isTruthy(condition)){
        return evalMonkey(node.consequence,env)
    }
    else if(node.alternative && node.alternative.token){
        return evalMonkey(node.alternative,env)
    }else{
        return singleNUll;
    }
}
//Return语句处理
//identify
function evalIdentifier(node,env){
    const val = env.get(node?.value);
    if(val){
        return val;
    }
    if(builtins[node?.value]){
        return builtins[node?.value];
    }

    return newMonkeyError(`identifier not found: ${node?.value}`)


}
//call array
function evalExpression(args,env){
    const res = [];
    for (let x of args) {
        const evaluated = evalMonkey(x,env)
        if(isError(evaluated)){
            return [evaluated]
        }
        res.push(evaluated)
    }
    return res
}
function extendFunctionEnv(fn,args){
    const env = newEncloseenv(fn.env)
    for (let paramIdx = 0; paramIdx  < fn.parameters.length; paramIdx++){
        env.set(fn.parameters[paramIdx].value,args[paramIdx])
    }
    return env
}
function unwrapReturnValue(obj){
    if(obj instanceof MonkeyReturnValue){
        return obj.value;
    }
    return obj
}
function applyFunction(fnobj,args){
    switch (true){
        case fnobj instanceof MonkeyFunction:
            const extendedEnv = extendFunctionEnv(fnobj,args)
            const evaluated = evalMonkey(fnobj.body,extendedEnv)
            return unwrapReturnValue(evaluated)
        case fnobj instanceof MonkeyBuiltin:
            return fnobj.fn(...args)
        default:
            return newMonkeyError(`not a function: ${fn.type}`)
    }

}
//索引表达式
function evalArrayIndexExpression(array,index){
    let idx = index.value;
    let max = array.elements.length-1
    if(idx < 0 || idx > max){
        return singleNUll
    }
    return array.elements[idx]
}
function evalHashIndexExpression(hash,index){
    if(!(index instanceof MonkeyInteger
        ||index instanceof MonkeyString
        ||index instanceof MonkeyBoolean
    )){
        return newMonkeyError(`unusable as hash key: ${index.type()}`)
    }
    const key = index;
    const value = hash.pairs[key.hashKey()]
    if(!value){
        return singleNUll
    }
    return value
}
function evalIndexExpression(left,index){
    if(left.type() === MonkeyObjectType.ARRAY &&
        index.type() === MonkeyObjectType.INTEGER
    ){
        return evalArrayIndexExpression(left,index)
    }else if(left.type() === MonkeyObjectType.HASH){
        return evalHashIndexExpression(left,index);
    }
    else{
        return newMonkeyError(`index op not supported`)
    }
}
function evalHashLiteral(node,env){
    const pairs = {}
    for (let [key,value] of node.pairs) {
        const k = evalMonkey(key,env);
        if(isError(k)){
            return k;
        }
        const v = evalMonkey(value,env);
        if(isError(v)){
            return v;
        }
        let hashed = k.hashKey()
        pairs[hashed] = v;
    }
    return new MonkeyHash(pairs)
}

function evalMonkey(node,env = new MonkeyEnvironment()){
    switch (true){
        case node instanceof Program:
            return evalProgram(node.statements,env)
        case node instanceof BlockStatement:
            return evalStatements(node.statements,env);
        case node instanceof ExpressionStatement:
            return evalMonkey(node.expression,env)
        case node instanceof IntegerLiteral:
            return new MonkeyInteger(node.value);
        case node instanceof BooleanLiteral:
            return isTrue(node.value)
        case node instanceof PrefixExpression:
            const right = evalMonkey(node.right,env)
            if(isError(right)){
                return right
            }
            return evalPrefixExpression(node.operator,right);
        case node instanceof InfixExpression:
            const left = evalMonkey(node.left,env);
            if(isError(left)){
                return left
            }
            const right_ = evalMonkey(node.right,env);
            if(isError(right_)){
                return right_
            }
            return evalInfixExp(node.operator,left,right_);
        case node instanceof IfExpression:
            return evalIfExpression(node,env);
        case node instanceof ReturnStatement:
            const val = evalMonkey(node.value,env)
            if(isError(val)){
                return val;
            }
            return new MonkeyReturnValue(val)
        case node instanceof LetStatement:
            const val1 = evalMonkey(node.value,env)
            if(isError(val1)){
                return val1;
            }
            env.set(node.name.value,val1)
            return val1;
        case node instanceof Identifier:
            return evalIdentifier(node,env)
        case node instanceof FunctionLiteral:
            const params = node.parameters
            const body = node.body;
            return new MonkeyFunction(params,body,env);
        case node instanceof CallExpression:
            const fnobj = evalMonkey(node.function,env)
            if(isError(fnobj)){
                return fnobj
            }
            const args = evalExpression(node.fnArgs,env);
            if(args.length === 1 && isError(args[0])){ //这一步检查是因为evalExpression返回的是一个只有错误信息的数组
                return args[0]
            }
            return applyFunction(fnobj,args)
        case node instanceof StringLiteral:
            return new MonkeyString(node.value)
        case node instanceof ArrayLiteral:
            const elements = evalExpression(node.elements,env);
            if(elements.length === 1 && isError(elements[0])){
                return elements[0]
            }
            return new MonkeyArray(elements)
        case node instanceof IndexExpression:
            const l = evalMonkey(node.left,env);
            if(isError(l)){
                return l
            }
            const index = evalMonkey(node.index,env);
            if(isError(index)){
                return index
            }
            return evalIndexExpression(l,index);
        case node instanceof HashLiteral:
            return evalHashLiteral(node,env);
    }
    return null;
}

export {evalMonkey}