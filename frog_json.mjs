import { readFile, writeFile } from 'node:fs/promises'

export const frogJSON = {
    read: async (file_path) => {
        const raw_string = await read_file(file_path)

        const tokens = tokenize(raw_string)
        validate_tokens(tokens)
        const output = parse(tokens)
        
        return output
    },
    parse: (raw_string) => {
        const tokens = tokenize(raw_string)
        validate_tokens(tokens)
        return parse(tokens)
    },
    write: async (file_path, object) => {
        const string = stringify(object)
        await write_file(file_path, string)
    },
    stringify: (object_or_array) => stringify(object_or_array)
}


// ================================================================================================================================
// ================================================================================================================================
// ================================================================================================================================



function tokenize(raw_string) {
    const tokens = []

    const punctuation = ['{', '}', '[', ']', ',', ':']
    const ignored_chars = [' ', '\n', '\r', '\t']

    // tokenize
    for (let i = 0; i < raw_string.length; i++) {
        const char = raw_string[i]

        if ( punctuation.includes(char) ) {
            tokens.push({type: 'punctuation', value: char})
        }
        else if ( char === '"' ) {
            const [ token, end ] = read_str(raw_string, i)
            tokens.push(token)
            i = end
        }
        else if ( is_valid_num(char) || char === '-' ) {
            const [ token, end ] = read_num(raw_string, i)
            tokens.push(token)
            i = end
        }
        else if ( raw_string.slice(i, i+4) === 'true' ) {
            tokens.push({type: 'literal', value: true})
            i += 3
        }
        else if ( raw_string.slice(i, i+5) === 'false' ) {
            tokens.push({type: 'literal', value: false})
            i += 4
        }
        else if ( raw_string.slice(i, i+4) === 'null' ) {
            tokens.push({type: 'literal', value: null})
            i += 3
        }
        else if ( ignored_chars.includes(char) ) {
            // skip
        }
        else {
            const context = get_context(raw_string, i)
            throw new Error(`Unexpected character '${char}' in '${context}' at character ${i} after token ${tokens.length}`)
        }
    }

    return tokens
}

function read_str(raw_string, i) {
    let j = i + 1

    let string = ""

    while ( raw_string[j] !== '"' ) {
        const char = raw_string[j]
        let added_char = ''

        if ( char === '\\' ) {
            [ added_char, j ] = handle_escape_char(raw_string, j)
        }
        else {
            added_char = raw_string.slice(j, j + 1)
        }
        string += added_char
        j++
    }

    const output = {type: 'string', value: string}

    if ( j >= raw_string.length ) {
        const context = get_context(raw_string, i)
        throw new Error(`Unclosed string in '${context}' at position ${i}`)
    }

    return [ output, j ]
}

function handle_escape_char(raw_string, i) {
    const escape_char = raw_string[i+1]
    let added_char = ''
    let skip_amount = 1

    if ( escape_char === '"' ) {
        added_char = '"'
    }
    else if ( escape_char === '\\' ) {
        added_char = '\\'
    }
    else if ( escape_char === '/' ) {
        added_char = '/'
    }
    else if ( escape_char === 'n' ) {
        added_char = '\n'
    }
    else if ( escape_char === 't' ) {
        added_char = '\t'
    }
    else if ( escape_char === 'r' ) {
        added_char = '\r'
    }
    else if ( escape_char === 'f' ) {
        added_char = '\f'
    }
    else if ( escape_char === 'b' ) {
        added_char = '\b'
    }
    else if ( escape_char === 'u' ) {
        const code = parseInt(raw_string.slice(i+2, i+6), 16)
        added_char = String.fromCharCode(code)
        skip_amount = 5
    }

    return [ added_char, i + skip_amount ]
}

function read_num(raw_string, i) {
    const allowed_num_chars = ['.', 'e', 'E', '+', '-']
    let j = i

    while ( j < raw_string.length && ( is_valid_num(raw_string[j]) || allowed_num_chars.includes(raw_string[j]) ) ) {
        j++
    }

    const num = { type: 'number', value: Number( raw_string.slice(i, j) ) }

    return [ num, j - 1 ]
}

function get_context(raw_string, i) {
    const range = 20
    return raw_string
        .slice(Math.max(0, i - range), i + range)
        .replace(/\r?\n|\r/g, '\\n')
}

const is_valid_num = (str) => str.trim() !== '' && !isNaN(Number(str))


// ================================================================================================================================
// ================================================================================================================================
// ================================================================================================================================


function validate_tokens(tokens) {
    // when life gives you challenges, skip them

    const braces = { opening_count: 0, closing_count: 0 }
    const square_brackets = { opening_count: 0, closing_count: 0 }

    for (let i = 0; i < tokens.length; i++) {
        const token = tokens[i]
        if ( is_punctuation(token, '{') ) braces.opening_count++
        else if ( is_punctuation(token, '}') ) braces.closing_count++
        else if ( is_punctuation(token, '[') ) square_brackets.opening_count++
        else if ( is_punctuation(token, ']') ) square_brackets.closing_count++
    }


    if ( tokens.length === 0 ) {
        throw new Error(`file is empty`)
    }
    else if ( braces.opening_count !== braces.closing_count || square_brackets.opening_count !== square_brackets.closing_count ) {
        throw new Error(`unbalanced amount of curly braces`)
    }
}


// ================================================================================================================================
// ================================================================================================================================
// ================================================================================================================================


function parse(tokens) {
    tokens = [...tokens]
    if ( tokens.length === 1 ) return tokens[0].value

    const type = is_punctuation(tokens[0], '{') ? 'object' : 'array'

    tokens.splice(0, 1)
    tokens.splice(tokens.length - 1, 1)

    const output = parse_recursion(tokens, type)
    return output
}

function parse_recursion(tokens, type) {
    const output = type === 'object' ? {} : []

    for (let i = 0; i < tokens.length; i++) {
        const token = tokens[i]

        if ( is_punctuation(token, '{') || is_punctuation(token, '[') ) {
            let namespace_name
            const closing_bracket = token.value === '{' ? '}' : ']'
            const slice_type = token.value === '{' ? 'object' : 'array'

            if ( type === 'object' ) {
                namespace_name = tokens[i-2].value
            }

            const token_slice = find_token_slice(tokens, i + 1, closing_bracket)

            if ( type === 'object' ) {
                output[namespace_name] = parse_recursion(token_slice, slice_type)
            } else if ( type === 'array' ) {
                output.push(parse_recursion(token_slice, slice_type))
            }

            i += token_slice.length + 1
        }
        else if ( type === 'object' && is_punctuation(token, ':') && !is_punctuation(tokens[i+1], '{') && !is_punctuation(tokens[i+1], '[') ) {
            const key = tokens[i-1].value
            const value = tokens[i+1].value
            output[key] = value
        }
        else if ( type === 'array' && !is_punctuation(token, ',') ) {
            output.push(token.value)
        }
    }

    return output
}

function find_token_slice(tokens, starting_point, closing_bracket) {
    const opening_bracket = closing_bracket === '}' ? '{' : '['
    let bracket_skip_count = 0

    for (let i = starting_point; i < tokens.length; i++) {
        const token = tokens[i]

        if ( is_punctuation(token, opening_bracket) ) {
            bracket_skip_count++
        }
        else if ( is_punctuation(token, closing_bracket) ) {
            if ( bracket_skip_count > 0 ) {
                bracket_skip_count--
                continue
            }
            return tokens.slice(starting_point, i)
        }
    }
}

const is_punctuation = (token, char) => token.type === 'punctuation' && token.value === char


// ================================================================================================================================
// ================================================================================================================================
// ================================================================================================================================


function stringify(object, whitespace = '', indentation = 4) {
    if ( typeof object !== 'object' || object === null ) throw new Error('invalid type passed into stringify()')

    const is_object = !Array.isArray(object)

    const opening_bracket = is_object ? '{' : '['
    const closing_bracket = is_object ? '}' : ']'
    const next_whitespace = whitespace + ' '.repeat(indentation)

    const entries = is_object ? Object.entries(object) : object.map(item => [null, item])

    const forbidden_values = [undefined, NaN, Infinity]
    let output = `${opening_bracket}\n`
    entries.forEach(([key, value], i) => {
        if ( value !== null && typeof value === 'object' ) output += stringify_nested(key, value, is_object, next_whitespace, indentation)
        else {
            const formatted_value = typeof value === 'string' ? format_string(value) : value
            if ( forbidden_values.includes(value) ) throw new Error('object containing forbidden value (undefined, Nan, Infinity) passed into frogJSON.stringify()')
            output += convert_pair(format_string(key), formatted_value, is_object, next_whitespace)
        }
        output += i === entries.length - 1 ? '\n' : ',\n'
    })

    output += `${whitespace}${closing_bracket}`
    return output
}

function stringify_nested(key, value, is_object, whitespace, indentation) {
    const nest_value = stringify(value, whitespace, indentation)
    return convert_pair(format_string(key), nest_value, is_object, whitespace)
}

const format_string = (string) => string === null
    ? null
    : `"${string
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\n/g, '\\n')
    .replace(/\r/g, '\\r')
    .replace(/\t/g, '\\t')
    .replace(/[\b]/g, '\\b')
    .replace(/\f/g, '\\f')}"`



const convert_pair = (key, value, is_object, whitespace) => is_object
    ? `${whitespace}${key}: ${value}`
    : `${whitespace}${value}`



// ================================================================================================================================
// ================================================================================================================================
// ================================================================================================================================


async function read_file(file_path) {
    try {
        const data = await readFile(file_path, 'utf8')
        return data
    } catch (err) {
        console.error('error reading file: ', err.message)
        throw err
    }
}

async function write_file(file_path, string) {
    try {
        await writeFile(file_path, string, 'utf8')
    } catch (err) {
        console.error('Error writing file:', err)
        throw err
    }
}