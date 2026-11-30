# frogJSON - simple json parser
a simple json parser that i made for fun, not for practical use\
keep in mind i did not implement validation so all functions assume that the input is not malformed
<br>
<br>

# setup
add the file to your project folder, then simply add
```javascript
import { frogJSON } from 'path/to/file'
```
<br>

# functions
## frogJSON.read(file_path)
simply reads a json file and returns an object, e.g.:
```javascript
let settings = await frogJSON.read('save/setting.json')
```
<br>

## frogJSON.parse(string)
takes a string, parses it and returns an object, e.g.:
```javascript
const theme = frogJSON.parse('{ "theme": "dark", "the_actual_best_theme": "white" }')
```
<br>

## frogJSON.write(file_path, object)
saves an object to a json file, e.g.:
```javascript
await frogJSON.write('save/setting.json', settings)
```
<br>

## frogJSON.stringify(object)
takes an object and returns a string, e.g.:
```javascript
const theme_string = frogJSON.parse({ theme: 'dark', the_actual_best_theme: 'white' })
```
<br>

# thats it
enjoy not using this ig
