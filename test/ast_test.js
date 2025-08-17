import {Lexer} from "../src/lexer.js";
import {Parser} from "../src/parser.js";
import {Identifier, LetStatement} from "../src/ast.js";
import {TokenType} from "../src/token.js";


const testString = () => {
    const lexer = new Lexer('')
    const parser = new Parser(lexer)
    const program = parser.parseProgram();

    program.statements = [
        new LetStatement(
            { type: TokenType.LET, literal: 'let' },
            new Identifier({ type: TokenType.IDENT, literal: 'myVar' }, 'myVar'),
            new Identifier(
                { type: TokenType.IDENT, literal: 'anotherVar' },
                'anotherVar'
            )
        ),
    ]

    const expectString = 'let myVar = anotherVar;'

    if(program.getString() !== expectString){
        throw new Error('解析String不一致')
    }
}

function main(){
    testString();
    console.log('All ast tests passed successfully!')
}
main()