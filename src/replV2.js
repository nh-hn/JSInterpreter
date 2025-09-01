import readline from "node:readline";
import { TokenType } from "./token.js";
import {Lexer} from "./lexer.js";
import {Parser} from "./parser.js";
import {evalMonkey,newEnvironment} from "./evaluator.js";
import {MonkeyNull} from "./object.js";
import {Compiler} from "./compiler.js";
import {VM} from "./vm.js";
import {SymbolTable} from "./symbolTable.js";
import {builtins} from "./builtins.js";

const PROMPT = ">> ";
const env = newEnvironment();
let globals = new Array(100).fill(null);
let constants = []
let symbolTable = new SymbolTable();

builtins.forEach((builtin,i) => {
    symbolTable.defineBuiltin(builtin.name,i)
})

const MONKEY_FACE = `            
            __,__
    .--. .-"     "-. .--.
  /.. \/ .-..-.  \/.. \ 
 | |  '|  /   Y   \  |'  | |
 | \   \\  \\ 0 | 0 /  /   / |
  \\ '-,\\.-"""""""-./, -' /
   ''-' /_   ^ ^   _\\ '-''
       |  \\._   _./  |
       \\   \\ '~' /   /
        '._ '-=-' _.'
           '-----'
`

const printParserErrors = (outputStream, errors) => {
    outputStream.write(MONKEY_FACE)
    outputStream.write('Woops! We ran into some monkey business here!\n')
    outputStream.write(' parser errors:\n')
    errors.forEach((msg) => outputStream.write('\t' + msg + '\n'))
}

function start(input = process.stdin, output = process.stdout) {
    const rl = readline.createInterface({
        input,
        output,
        prompt: PROMPT,
    });

    rl.prompt();

    rl.on("line", (line) => {
        const l = new Lexer(line);
        const parser = new Parser(l);
        const program = parser.parseProgram();
        if(parser.getError().length !== 0){
            printParserErrors(output,parser.getError())
            rl.prompt();
            return;
        }
        const comp = new Compiler(constants,symbolTable);
        const compileErr = comp.compile(program)
        if(comp.errors.length !== 0) {
            console.error(`Woops! Compilation failed:\n ${compileErr}`)
        }
        const machine = new VM(comp.bytecode(),globals)
        const runErr = machine.run();
        if(runErr){
            console.error(`Woops! Executing bytecode failed:\n ${runErr}`)
        }
        const stackTop = machine.lastPoppedStackElem();
        if(stackTop && typeof stackTop.inspect === 'function'){
            console.log(stackTop.inspect())
        }
        rl.prompt();
    });

    rl.on("close", () => {
        console.log("Bye!");
        process.exit(0);
    });
}



start()
