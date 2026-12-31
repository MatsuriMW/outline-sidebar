#!/usr/bin/env node
import {
  buildCoreOutlineTools,
  dispatchCoreOutlineTool,
  startStdioRpcServer
} from '../lib/mcp-transport.mjs';
import {
  buildOutlinePayload,
  clearOutlineSession,
  loadSession,
  recordTurnNode,
  refineOutline,
  regroupOutlineNodes,
  requireConversationId,
  toMarkdown
} from './agy-store.mjs';

const CONV_ID_DESC =
  'Exact Conversation ID from <user_information> (required to isolate per-conversation outlines).';

function resolveScopedConvId(args) {
  try {
    return requireConversationId((args && args.conversationId) || process.env.ANTIGRAVITY_CONVERSATION_ID);
  } catch {
    throw new Error(
      'conversationId is required (pass Conversation ID from <user_information>) to avoid cross-conversation leakage.'
    );
  }
}

const TOOLS = buildCoreOutlineTools({
  idField: 'conversationId',
  idDescription: CONV_ID_DESC,
  includeAnnotations: false
});

function handleRpcRequest(msg) {
  const { id, method, params } = msg;

  if (method === 'initialize') {
    const clientVersion = (params && params.protocolVersion) || '2025-06-18';
    return {
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: clientVersion,
        capabilities: {
          tools: { listChanged: false }
        },
        serverInfo: {
          name: 'outline-sidebar',
          version: '1.16.0'
        }
      }
    };
  }

  if (method === 'ping') {
    return { jsonrpc: '2.0', id, result: {} };
  }

  if (method === 'tools/list') {
    return { jsonrpc: '2.0', id, result: { tools: TOOLS } };
  }

  if (method === 'tools/call') {
    const toolName = params && params.name;
    const args = (params && params.arguments) || {};

    try {
      const coreReply = dispatchCoreOutlineTool(id, toolName, args, {
        resolveId: resolveScopedConvId,
        recordTurn: (convId, a) => recordTurnNode({ ...a, conversationId: convId }),
        loadSessionForGet: loadSession,
        buildPayload: buildOutlinePayload,
        toMarkdown,
        regroup: regroupOutlineNodes,
        refine: refineOutline,
        clear: clearOutlineSession,
        clearMessage: 'Outline cleared for current conversation.'
      });
      if (coreReply) return coreReply;

      return {
        jsonrpc: '2.0',
        id,
        error: { code: -32601, message: `Unknown tool: ${toolName}` }
      };
    } catch (err) {
      return {
        jsonrpc: '2.0',
        id,
        result: {
          content: [{ type: 'text', text: `Outline tool error: ${err.message}` }],
          isError: true
        }
      };
    }
  }

  // Notifications (no id) require no response
  if (id === undefined || id === null) {
    return null;
  }

  return {
    jsonrpc: '2.0',
    id,
    error: { code: -32601, message: `Method not found: ${method}` }
  };
}

startStdioRpcServer(handleRpcRequest);
