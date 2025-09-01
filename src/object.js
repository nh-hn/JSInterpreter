const MonkeyObjectType = {
    INTEGER: 'INTEGER',
    BOOLEAN: 'BOOLEAN',
    NULL: 'NULL',
    RETURN_VALUE: 'RETURN_VALUE',
    ERROR:'ERROR',
    FUNCTION: 'FUNCTION',
    STRING:'STRING',
    BUILTIN:'BULITIN',
    ARRAY:'ARRAY',
    HASH:'HASH',
    COMPILED_FUNCTION_OBJ:'COMPILED_FUNCTION_OBJ',
    CLOSURE_OBJ:'CLOSURE_OBJ',

}

class MonkeyInteger{
    constructor(value){
        this.value = value;
    }
    type(){
        return MonkeyObjectType.INTEGER
    }
    inspect(){
        return this.value.toString();
    }
    hashKey(){
        const hash = {
            type:this.type(),
            value:this.value,
        }
        return JSON.stringify(hash);
    }
}
class MonkeyBoolean{
    constructor(value){
        this.value = value;
    }
    type(){
        return MonkeyObjectType.BOOLEAN
    }
    inspect(){
        return this.value.toString();
    }
    hashKey(){
        const hash = {
            type:this.type(),
            value:this.value,
        }
        return JSON.stringify(hash);
    }
}

class MonkeyNull{
    type(){
        return MonkeyObjectType.NULL
    }
    inspect(){
        return "null";
    }
}
class MonkeyReturnValue{
    constructor(value){
        this.value = value;
    }
    type(){
        return MonkeyObjectType.RETURN_VALUE
    }
    inspect(){
        return this.value.toString();
    }
}

class MonkeyError{
    constructor(message){
        this.message = message;
    }
    type(){
        return MonkeyObjectType.ERROR
    }
    inspect(){
        return 'ERROR:' + this.message
    }
}

class MonkeyEnvironment{
    constructor(outer=null) {
        this.store = {}
        this.outer = outer;//作用域变量名重复问题
    }
    get(name){
        let obj = this.store[name];
        if(!obj && this.outer){
            return this.outer.get(name)
        }
        return obj;
    }
    set(name, value){
        this.store[name] = value
        return value
    }
}

class MonkeyFunction{
    constructor(parameters,body,env){
        this.parameters = parameters;
        this.body = body
        this.env = env
    }
    type(){
        return MonkeyObjectType.FUNCTION
    }
    inspect(){
        let params = []
        for (const p of this.parameters){
            params.push(p.getString())
        }
        return `fn(${params.join(', ')}) {\n${this.body.getString()}\n}`;
    }
}

class MonkeyString{
    constructor(value) {
        this.value = value;
    }
    type(){
        return MonkeyObjectType.STRING
    }
    inspect(){
        return this.value.toString()
    }
    hashKey(){
        const hash = {
            type:this.type(),
            value:this.value,
        }
        return JSON.stringify(hash);
    }
}

class MonkeyBuiltin{
    constructor(fn) {
        this.fn = fn;
    }
    type(){
        return MonkeyObjectType.BUILTIN
    }
    inspect(){
        return 'builtin function'
    }
}

class MonkeyArray{
    constructor(elements) {
        this.elements = elements
    }
    type(){
        return MonkeyObjectType.ARRAY
    }
    inspect(){
        let out = ''
        const elestr = []
        for (let x of this.elements) {
            elestr.push(x.inspect())
        }
        out += '['
        out += elestr.join(', ')
        out += ']'
        return out;
    }
}

class MonkeyHash{
    constructor(pairs){
        this.pairs = pairs;
    }
    type(){
        return MonkeyObjectType.HASH
    }
    inspect(){
        let out = '';
        const elstr = []
        for (let x in this.pairs) {
            const keyobj = JSON.parse(x)
            elstr.push(`${keyobj.value}: ${this.pairs[x].value}`)
        }
        out += '{'
        out += elstr.join(', ')
        out += '}'
        return out;
    }
}

//表示函数：保存从函数字面量编译获得的code.Instructions
class CompiledFunction{
    constructor(instructions,numLocals,numParameters) {
        this.instructions = instructions;
        this.numLocals = numLocals;
        this.numParameters = numParameters;
    }
    typr(){
        return MonkeyObjectType.COMPILED_FUNCTION_OBJ
    }
    inspect(){
        return `CompiledFunction[${this.instructions.toString()}]`
    }
}

//闭包类
class Closure{
    constructor(fn,free) {
        this.fn = fn;
        this.free = free;
    }
    type(){
        return MonkeyObjectType.CLOSURE_OBJ
    }
    inspect(){
        return `Closure[${JSON.stringify(this)}]`
    }
}

export {Closure,CompiledFunction,MonkeyHash,MonkeyArray,MonkeyBuiltin,MonkeyString,MonkeyFunction,MonkeyEnvironment,MonkeyError,MonkeyInteger,MonkeyBoolean,MonkeyNull,MonkeyObjectType,MonkeyReturnValue}